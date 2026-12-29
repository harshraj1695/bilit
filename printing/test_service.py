import base64
import io
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image
from service import encode, handle


class PrinterTests(unittest.TestCase):
    def test_protocol(self):
        output = subprocess.check_output([sys.executable, Path(__file__).with_name("service.py")],
                                         input=b'invalid\n{"op":"disconnect","id":"abc"}\n')
        self.assertIn(b'INVALID_JSON', output)
        self.assertIn(b'"id": "abc"', output)

    @patch("service.usb.util.dispose_resources")
    @patch("service.usb.util.claim_interface")
    def test_mock_printer(self, claim, dispose):
        printer = Mock()
        info = dict(vendor=1, product=2, interface=3, endpoint=4)
        devices = [(printer, info)]

        def send(op):
            return handle(dict(op=op, id=op, args={"device": info}), lambda: devices)

        self.assertEqual(send("discover_printers")["data"], [info])
        self.assertTrue(send("test_connection")["success"])
        printer.write.side_effect = lambda ep, packet, timeout: len(packet)
        self.assertEqual(send("test_print")["data"], "submitted")
        printer.write.side_effect = lambda *a, **kw: 0
        self.assertEqual(send("test_print")["error"], "PARTIAL_WRITE")
        self.assertEqual(printer.write.call_count, 2)
        self.assertEqual(dispose.call_count, 3)
        devices.clear()
        self.assertEqual(send("test_print")["error"], "DISCONNECTED")

    def test_offline_rendering(self):
        buf = io.BytesIO()
        Image.new("RGB", (128, 64), "white").save(buf, "PNG")
        self.assertIn(b"Sale", encode("print_receipt", {"text": "Sale"}))
        self.assertTrue(encode("print_barcode", {"code": "LP260129"}))
        self.assertTrue(encode("print_barcode", {"code": "Sample", "qr": True}))
        self.assertTrue(encode("print_image", {"png": base64.b64encode(buf.getvalue())}))
