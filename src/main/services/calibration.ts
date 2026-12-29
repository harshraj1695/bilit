import bwipjs from "bwip-js/node";
import { testCode, type Alignment } from "../../shared/hardware";
export function align(html: string, { x, y, scale }: Alignment) {
  if (!x && !y && scale === 100) return html;
  return html.replace(
    "</style>",
    `body>main,body>section,body>article{transform-origin:top left;transform:translate(${x}mm,${y}mm) scale(${scale / 100})}</style>`,
  );
}
export function testPage(width: number, height: number) {
  const svg = bwipjs.toSVG({
    bcid: "code128",
    text: testCode,
    height: 9,
    paddingwidth: 12,
  });
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><style>
 @page{size:${width}mm ${height}mm;margin:0}
 body{margin:0;font:8px system-ui;text-align:center}
 main{position:relative;background:white;width:${width}mm;height:${height}mm;overflow:hidden}
 .target{position:absolute;inset:2mm;border:.2mm solid black;display:flex;flex-direction:column;justify-content:center;align-items:center}
 svg{width:min(100%,50mm);height:9mm;display:block}
 .ruler{box-sizing:border-box;width:20mm;height:1.5mm;border:solid black;border-width:0 .25mm .25mm}
 @media screen{body{background:#ddd;padding:6mm}main{margin:auto}}
 </style></head><body><main><div class="target"><b>TEST · ${width} × ${height} mm</b>${svg}<strong>${testCode}</strong><div class="ruler"></div>20 mm</div></main></body></html>`;
}
