const corsHeaders = origin => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
});
function json(data,status=200,origin="*"){
  return new Response(JSON.stringify(data),{status,headers:{...corsHeaders(origin),"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
function outputText(payload){
  if(payload.output_text) return payload.output_text;
  for(const item of payload.output||[]) for(const part of item.content||[]) if(part.type==="output_text") return part.text||"";
  return "";
}
async function callModel(env,input,maxTokens=1200){
  const response=await fetch("https://api.openai.com/v1/responses",{
    method:"POST",
    headers:{"Authorization":"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({model:env.OPENAI_MODEL||"gpt-4.1-mini",input,max_output_tokens:maxTokens,store:false})
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(payload.error?.message||"خطا در سرویس مدل");
  return outputText(payload);
}
export default {
  async fetch(request,env){
    const requestOrigin=request.headers.get("Origin");
    const origin=requestOrigin||"*";
    const allowed=env.ALLOWED_ORIGIN||"*";
    const corsOrigin=allowed==="*"?origin:allowed;
    if(allowed!=="*"&&requestOrigin&&requestOrigin!==allowed) return json({error:"Origin not allowed"},403,allowed);
    const url=new URL(request.url);
    if(request.method==="GET"&&url.pathname==="/") return json({service:"Overlap AI Gateway",status:"ok",routes:["/api/assistant","/api/extract"]},200,corsOrigin);
    if(request.method==="OPTIONS") return new Response(null,{headers:corsHeaders(corsOrigin)});
    if(request.method!=="POST") return json({error:"Method not allowed"},405,corsOrigin);
    if(!env.OPENAI_API_KEY) return json({error:"OPENAI_API_KEY is not configured"},503,corsOrigin);
    try{
      const raw=await request.text();
      if(raw.length>11_000_000) return json({error:"Request too large"},413,corsOrigin);
      const body=JSON.parse(raw);
      const system="شما دستیار تخصصی کنترل کیفیت دربندی قوطی فلزی هستید. فقط بر اساس داده‌های ارسالی و حدود مرجع صریحاً ارائه‌شده پاسخ بده. هیچ حد استاندارد، رابطه ریاضی، مقدار یا علت قطعی را جعل نکن. اگر داده کافی نیست، سؤال روشن‌کننده بپرس. بین هشدار محاسباتی، احتمال عیب و تشخیص قطعی تفاوت بگذار. برای تنظیم مکانیکی دستگاه دستور خطرناک یا عدد تنظیمی حدسی نده؛ توصیه کن با دستورالعمل مصوب و مسئول فنی تطبیق شود. پاسخ را به فارسی روشن و ساختاریافته ارائه کن.";
      if(url.pathname==="/api/assistant"){
        const context=JSON.stringify({container:body.container,unit:body.unit,limits:body.limits,summary:body.summary,records:body.records});
        const answer=await callModel(env,[{role:"system",content:[{type:"input_text",text:system}]},{role:"user",content:[{type:"input_text",text:"داده‌های تحلیل:\n"+context+"\n\nپرسش کاربر:\n"+String(body.question||"") }]}]);
        return json({answer},200,corsOrigin);
      }
      if(url.pathname==="/api/extract"){
        const image=String(body.image||"");
        if(!/^data:image\/(png|jpeg|webp);base64,/.test(image)) return json({error:"Only PNG, JPEG and WEBP images are accepted"},400,corsOrigin);
        if(image.length>10_800_000) return json({error:"Image too large"},413,corsOrigin);
        const prompt="از تصویر برگه کنترل کیفیت دربندی قوطی، فقط مقادیر قابل خواندن پارامترهای SL، ST، CH، BH، Te و Tb را استخراج کن. واحد را فقط یکی از mm یا thou اعلام کن؛ اگر واحد نامشخص است null بنویس. هیچ عددی را حدس نزن. خروجی فقط JSON معتبر شامل کلیدهای fields، unit و notes باشد. fields باید شامل کلیدهای SL، ST، CH، BH، Te و Tb باشد و مقدار هر کلید عدد یا null باشد. unit فقط mm، thou یا null باشد و notes یک رشته متنی باشد.";
        const answer=await callModel(env,[{role:"system",content:[{type:"input_text",text:"شما سامانه OCR دقیق برای اسناد اندازه‌گیری صنعتی هستید. مقادیر ناخوانا را null ثبت کن و حدس نزن."}]},{role:"user",content:[{type:"input_text",text:prompt},{type:"input_image",image_url:image}]}],700);
        const cleaned=answer.replace(/^\s*```(?:json)?/i,"").replace(/```\s*$/,"").trim();
        let extracted;
        try{extracted=JSON.parse(cleaned);}catch{return json({error:"Model returned invalid extraction JSON"},502,corsOrigin);}
        return json(extracted,200,corsOrigin);
      }
      return json({error:"Not found"},404,corsOrigin);
    }catch(error){
      return json({error:error.message||"Internal error"},500,corsOrigin);
    }
  }
};
