"use client";

import { useEffect, useState } from "react";

type Props = { query:string; options:string[]; pick:(city:string)=>void };
export function CityOptions({query,options,pick}:Props) {
  const [found,setFound]=useState<{query:string; options:string[]}>({query:"",options:[]});
  useEffect(()=>{
    if (options.length || query.trim().length<2) return;
    let active=true;
    const timer=setTimeout(()=>{
      // Load the index only after city input, never Gemini on keypress.
      void import("@/lib/city-index").then(({lookup})=>{
        if (active) setFound({query,options:lookup(query,true).options.slice(0,4)});
      }).catch(()=>{ /* The server still resolves submissions if the chunk fails. */ });
    },160);
    return ()=>{ active=false; clearTimeout(timer); };
  },[query,options]);
  const choices=options.length ? options : found.query===query ? found.options : [];
  if (!choices.length) return null;
  return <section className="city-options" aria-label="Location suggestions">
    {choices.map(city=><button type="button" key={city} onMouseDown={event=>event.preventDefault()}
      onClick={()=>pick(city)}>{city}</button>)}
  </section>;
}
