"use client";

import { useState } from "react";

const products = [
  ["Roller Shades", "Clean, versatile custom shading.", "卷帘", "简洁实用的定制遮阳帘。"],
  ["Zebra Shades", "Layered light-control options.", "斑马帘", "可调节光线的双层面料选择。"],
  ["Cellular Shades", "Honeycomb-style window coverings.", "蜂巢帘", "蜂巢结构窗饰产品。"],
  ["Roman Shades", "Tailored fabric window treatments.", "罗马帘", "精致的布艺窗饰选择。"],
  ["Custom Drapery", "Fabric and sheer drapery solutions.", "定制布帘", "布帘与纱帘定制方案。"],
  ["Motorized Options", "Motor and remote-control options, subject to compatibility.", "电动窗饰", "电机及遥控配置需确认兼容性。"],
] as const;

export default function WholesalePage() {
  const [locale, setLocale] = useState<"en" | "zh">("en");
  const zh = locale === "zh";
  return (
    <main style={{maxWidth:1100,margin:"0 auto",padding:"40px 20px",fontFamily:"Arial, sans-serif",lineHeight:1.6,color:"#182b43"}}>
      <nav style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,flexWrap:"wrap"}}>
        <a href="/" style={{color:"inherit",fontWeight:800,textDecoration:"none"}}>BRAUN BLINDS</a>
        <button type="button" onClick={()=>setLocale(zh?"en":"zh")} aria-label="Change language" style={{padding:"8px 14px",border:"1px solid #b5bdc8",borderRadius:8,background:"white",color:"#182b43",cursor:"pointer"}}>{zh?"English":"中文"}</button>
      </nav>
      <header style={{padding:"72px 0 42px"}}>
        <p style={{letterSpacing:3,fontSize:13,fontWeight:700,color:"#886c38"}}>{zh?"美国与加拿大 · 批发合作":"USA & CANADA · WHOLESALE INQUIRIES"}</p>
        <h1 style={{fontSize:"clamp(32px,5vw,58px)",lineHeight:1.12,maxWidth:850,margin:"18px 0"}}>{zh?"定制窗帘批发合作":"Your Wholesale Partner for Custom Window Treatments"}</h1>
        <p style={{fontSize:19,maxWidth:720,color:"#526174"}}>{zh?"为窗帘经销商和室内设计师提供多样化定制窗饰产品。欢迎联系了解合作方式。":"Explore custom shades, drapery, and motorized options for window treatment dealers and interior designers."}</p>
        <a href="mailto:sales@braunblinds.com?subject=Braun%20Blinds%20Wholesale%20Inquiry" style={{display:"inline-block",marginTop:18,background:"#182b43",color:"white",padding:"14px 22px",borderRadius:8,textDecoration:"none",fontWeight:700}}>{zh?"发送批发合作邮件":"Contact Our Wholesale Team"}</a>
      </header>
      <section aria-labelledby="products-heading">
        <h2 id="products-heading" style={{fontSize:28}}>{zh?"产品系列":"Explore Our Product Categories"}</h2>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16,marginTop:22}}>
          {products.map(([name,description,nameZh,descriptionZh])=><article key={name} style={{border:"1px solid #e0e4e9",borderRadius:12,padding:22,background:"#fafbfc"}}><h3 style={{margin:"0 0 8px",fontSize:19}}>{zh?nameZh:name}</h3><p style={{margin:0,color:"#526174"}}>{zh?descriptionZh:description}</p></article>)}
        </div>
      </section>
      <section style={{marginTop:55,padding:28,background:"#f2f5f8",borderRadius:14}} aria-labelledby="partner-heading">
        <h2 id="partner-heading" style={{marginTop:0}}>{zh?"经销商与设计师合作":"For Dealers & Interior Designers"}</h2>
        <p>{zh?"请通过邮件提供公司名称、所在州或省、业务类型、产品需求。我们的团队将回复合作信息。":"Email us your company name, state or province, business type, and product interests. Our team can discuss available wholesale options and next steps."}</p>
        <p><strong>{zh?"邮箱":"Email"}:</strong> <a href="mailto:sales@braunblinds.com">sales@braunblinds.com</a></p>
        <p style={{fontSize:13,color:"#526174"}}>{zh?"批发价格、账户资格、交期与产品兼容性须单独确认。本页面不创建账户或提交订单。":"Wholesale eligibility, pricing, lead times, and compatibility require confirmation. This page does not create accounts, accept orders, or submit information to an ERP."}</p>
      </section>
      <footer style={{marginTop:44,paddingTop:20,borderTop:"1px solid #e0e4e9",fontSize:14,color:"#526174"}}>© Braun Blinds · <a href="https://braunblinds.com">braunblinds.com</a></footer>
    </main>
  );
}
