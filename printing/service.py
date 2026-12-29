"""One JSON request per line. USB devices are opened only for explicit jobs."""
import base64
import io
import json
import sys
from pathlib import Path
from functools import lru_cache

import barcode
from barcode.writer import ImageWriter
from contextlib import redirect_stdout
import qrcode
import usb.core
import usb.util
from usb.backend import libusb1
from escpos.printer import Dummy
from PIL import Image


@lru_cache
def backend():
    if getattr(sys, "frozen", False):
        library = Path(sys._MEIPASS) / "libusb-1.0.dylib"
        if not library.is_file():
            raise RuntimeError("MISSING_LIBUSB")
        driver = libusb1.get_backend(find_library=lambda _: str(library))
    else:
        driver = libusb1.get_backend()
    if driver is None:
        raise RuntimeError("LIBUSB_UNAVAILABLE")
    return driver


def discover():
    for device in usb.core.find(find_all=True, backend=backend()):
        try:
            for interface in device.get_active_configuration():
                if interface.bInterfaceClass != 7 or interface.bAlternateSetting:
                    continue
                for ep in interface:
                    if (usb.util.endpoint_direction(ep.bEndpointAddress) == usb.util.ENDPOINT_OUT
                            and usb.util.endpoint_type(ep.bmAttributes) == usb.util.ENDPOINT_TYPE_BULK):
                        yield device, dict(vendor=device.idVendor, product=device.idProduct,
                                           interface=interface.bInterfaceNumber, endpoint=ep.bEndpointAddress)
        except usb.core.USBError:
            continue


def encode(op, args):
    printer = Dummy()
    printer.hw("INIT")
    if op == "test_print":
        printer.text("Lalita POS - USB test\n")
    elif op == "print_barcode":
        value = args["code"]
        if not value.isascii() or not 1 <= len(value) <= 48:
            raise ValueError()
        if args.get("qr"):
            printer.image(qrcode.make(value).get_image())
        else:
            symbol = barcode.get("code128", value, writer=ImageWriter())
            printer.image(symbol.render({"write_text": False, "dpi": 203}))
    elif op in ("print_image", "print_receipt") and "png" in args:
        data = base64.b64decode(args["png"], validate=True)
        with Image.open(io.BytesIO(data), formats=["PNG"]) as image:
            if image.width > 1024 or image.height > 16000:
                raise ValueError()
            printer.image(image, fragment_height=512)
    elif op == "print_receipt":
        text = args["text"]
        if len(text) > 8192 or not all(c.isprintable() or c == "\n" for c in text):
            raise ValueError()
        printer.text(text)
    else:
        raise ValueError()
    printer.ln(3)
    if args.get("cut") is True:
        printer.cut()
    return printer.output


def handle(request, devices=discover):
    result = {"id": request.get("id"), "success": False}
    try:
        op, args = request["op"], request.get("args", {})
        if not isinstance(result["id"], str) or not result["id"] or not isinstance(args, dict):
            raise ValueError()
        if op == "disconnect":
            data = "closed"
        elif op == "discover_printers":
            data = [info for _, info in devices()]
        else:
            matches = [(d, info) for d, info in devices() if info == args["device"]]
            if len(matches) != 1:
                raise RuntimeError("DISCONNECTED" if not matches else "AMBIGUOUS_DEVICE")
            device, info = matches[0]
            index = info["interface"]
            try:
                usb.util.claim_interface(device, index)
                if op in ("get_device_info", "get_printer_status", "test_connection"):
                    data = info
                else:
                    packet = encode(op, args)
                    if device.write(info["endpoint"], packet, timeout=10000) != len(packet):
                        raise RuntimeError("PARTIAL_WRITE")
                    data = "submitted"
            finally:
                usb.util.dispose_resources(device)
        return dict(result, success=True, data=data)
    except usb.core.USBError:
        return dict(result, error="USB_ACCESS_OR_WRITE_FAILED")
    except RuntimeError as error:
        return dict(result, error=str(error))
    except Exception:
        return dict(result, error="INVALID_REQUEST_OR_RENDER_FAILURE")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        backend()
        if not encode("test_print", {}) or not encode("print_barcode", {"code": "LP260129"}):
            sys.exit(1)
        print("Bundled USB backend and ESC/POS renderer ready")
    else:
        for line in sys.stdin:
            try:
                obj = json.loads(line)
                with redirect_stdout(sys.stderr):
                    response = handle(obj if isinstance(obj, dict) else {})
            except ValueError:
                response = {"id": None, "success": False, "error": "INVALID_JSON"}
            print(json.dumps(response), flush=True)
