// Original line drawings. Shared baseline keeps the horizon level when switching markets.
function Minaret({ x, height }: { x: number; height: number }) {
  return <g transform={`translate(${x} 170) scale(1 ${height / 100})`}>
    <path d="M-4 0 -3 -76 -6 -81 -3 -81 Q-6 -87 0 -93 Q6 -87 3 -81 H6 L3 -76 4 0Z M0 -93V-100 M-5 -57H5 M-5 -54H5 M-5 -29H5 M-5 -26H5 M0 -76V0" />
  </g>;
}

function Fort() {
  return <>
    <path d="M78 170V139H342V170Z M129 170V124H291V170Z"/>
    {[155,210,265].map((x,i) => <g key={x} transform={`translate(${x} 124) scale(${i === 1 ? 1.27 : 1})`}>
      <path d="M-19 0V-6C-37 -29 -6 -31 0 -46C6 -31 37 -29 19 -6V0Z M0 -46V-56 M-19 -6H19 M-11 -6Q-17 -23 0 -46Q17 -23 11 -6"/>
    </g>)}
    {Array.from({length:17},(_,i)=><path key={i} transform={`translate(${85+i*15} 170)`} d="M0 0V-13Q0 -19 5 -22Q10 -19 10 -13V0"/>)}
    <path d="M186 170V110H234V170Z M193 170V144Q193 133 210 125Q227 133 227 144V170 M186 116H234"/>
    {[78,125,295,342].map(x=><Minaret key={x} x={x} height={x===78||x===342?116:74}/>)}
  </>;
}

function Faisal() {
  return <>
    <path d="M0 136L47 110L77 120L142 88L185 106L230 95L269 104L316 78L379 119L420 102V170H0Z" opacity=".42"/>
    {[125,295].map(x=><Minaret key={x} x={x} height={132}/>)}
    <path d="M68 170V154L210 79L352 154V170Z M68 154H352 M210 79L133 154H287Z M210 79L162 154 M210 79L258 154 M210 79V62 M68 162H352"/>
    {Array.from({length:21},(_,i)=><path key={i} d={`M${80+i*13} 154v16`}/>)}
    {[70,350].map(x=><Minaret key={x} x={x} height={151}/>)}
  </>;
}

function Mazar() {
  return <>
    <path d="M82 170V165H338V170 M98 165V158H322V165 M115 158L126 85L210 71L294 85L305 158Z M210 71V158 M126 91L210 77L294 91 M154 80A56 56 0 0 1 266 80L210 71Z M175 76Q179 22 210 24Q241 22 245 76 M207 23V15"/>
    {[1,-1].map(k=><g key={k} transform={`translate(210 0) scale(${k} 1)`}>
      <path d="M20 158V124Q20 106 45 96Q70 110 70 128V158Z M25 158V126Q25 110 45 101Q65 113 65 129V158 M77 94L82 155 M10 84V155 M115 157Q128 122 120 106 M120 106Q101 101 98 118Q110 110 120 106Q130 88 143 102Q130 101 120 106Q143 103 145 123Q132 111 120 106Q111 85 95 94Q111 97 120 106"/>
    </g>)}
  </>;
}

export function CityPrint({ city }: { city: string }) {
  return <svg aria-hidden="true" viewBox="0 0 420 191" className="city-print" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" fill="var(--background)">
    <path d="M0 170H420 M31 176H389 M122 182H298" opacity=".5"/>
    {Array.from({length:34},(_,i)=>{
      const height = 9 + (i*47)%32;
      return <path key={i} opacity=".55" d={`M${6+i*12} 170v-${height}h11v${height}M${9+i*12} ${174-height}h5m-5 4h5`} />;
    })}
    {city === "Lahore" ? <Fort /> : city === "Islamabad" ? <Faisal /> : <Mazar />}
    <path d="M22 170H398" />
  </svg>;
}

