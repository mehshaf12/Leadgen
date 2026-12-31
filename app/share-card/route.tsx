import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";

export async function GET() {
  const [icon, font] = await Promise.all([
    readFile(join(process.cwd(), "public/pwa/icon-512.png")),
    readFile(join(process.cwd(), "app/fonts/Fastelar.ttf")),
  ]);
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "64px 76px", background: "linear-gradient(120deg,#070e1c,#103450)", color: "#e0ecf4", fontFamily: "sans-serif" }}>
      {[720, 570, 420, 270, 120].map(size =>
        <div key={size} style={{ display: "flex", position: "absolute", left: 1110-size/2, top: 310-size/2, width: size, height: size, borderRadius: "50%", border: "2px solid #327093" }} />
      )}
      <div style={{display:"flex",alignItems:"center",fontSize:46}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={"data:image/png;base64,"+icon.toString("base64")} alt="" width={72} height={72} style={{marginRight:16,borderRadius:18}} />LeadGen
      </div>
      <div style={{display:"flex",fontFamily:"Fastelar",fontSize:94,marginTop:65}}>Find local businesses</div>
      <div style={{display:"flex",fontFamily:"Fastelar",fontSize:94,color:"#99e7ff"}}>worth calling.</div>
      <div style={{display:"flex",marginTop:"auto",fontSize:30,color:"#b8d6e9"}}>tryleadgen.app</div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name:"Fastelar", data:font, weight:400 }] }
  );
}
