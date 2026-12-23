import type { ReactNode } from 'react';
import { PAINT } from './paints.ts';
import {
  Balloon,
  Bunting,
  Car,
  Cloud,
  Coins,
  Dog,
  Heart,
  Home,
  Land,
  Person,
  Pine,
  Road,
  Tower,
  Tree,
} from './parts.tsx';

const home = (
  <Land sun={[318, 24]}>
    <Cloud x={80} y={36} />
    <Cloud x={236} y={28} s={0.8} />
    <Home x={132} s={1.05} wall={PAINT.rose} roof={PAINT.roofDark} />
    <Home x={222} s={1.4} />
    <Home x={308} s={1.05} wall={PAINT.butter} roof={PAINT.roofTeal} />
    <Tree x={174} s={1.1} />
    <Tree x={268} s={0.9} />
    <Tree x={346} s={1.2} />
    <Road />
    <path d="M178 90V62h2.500v28Z" fill={PAINT.wood} />
    <path d="M166 62h28v13h-28Z" fill={PAINT.red} />
    <path d="M180 64l7 5h-2v4h-10v-4h-2Z" fill={PAINT.white} />
  </Land>
);

const family = (
  <Land sun={[48, 26]}>
    <Cloud x={150} y={30} />
    <Home x={292} s={1.5} wall={PAINT.butter} />
    <Tree x={236} s={1.2} />
    <Tree x={344} s={1.1} />
    <path
      d="M96 92v-9h118v9M104 83v-5M124 83v-5M144 83v-5M164 83v-5M184 83v-5M204 83v-5"
      stroke={PAINT.white}
      strokeWidth="2.500"
      fill="none"
    />
    <Person x={130} y={95} s={1.35} top={PAINT.teal} look={1} />
    <Person x={158} y={95} s={1.3} top={PAINT.gold} look={2} />
    <Person x={181} y={95} s={0.9} top={PAINT.red} look={0} isCheering />
    <Dog x={210} y={95} s={1.1} />
    <Balloon x={190} y={54} s={0.9} tone={PAINT.pink} />
  </Land>
);

const child = (
  <Land sun={[322, 24]}>
    <Cloud x={100} y={32} />
    <Tree x={120} s={1.3} />
    <Tree x={306} s={1.5} />
    <path
      d="M150 92 164 50h42l14 42M164 50l-14 42M206 50l14 42"
      stroke={PAINT.red}
      strokeWidth="3"
      fill="none"
    />
    <path d="M176 50v28M192 50v28" stroke={PAINT.ink} strokeWidth="1" />
    <path d="M173 78h22v3h-22Z" fill={PAINT.wood} />
    <Person x={184} y={88} s={0.95} top={PAINT.gold} look={2} isCheering />
    <path d="M236 82a14 14 0 0 1 28 0v2h-28Z" fill={PAINT.blue} />
    <path d="M236 82a14 14 0 0 1 14-14v14Z" fill={PAINT.glassLight} />
    <path d="M264 82l9-12h5" stroke={PAINT.ink} strokeWidth="2" fill="none" />
    <circle cx="242" cy="90" r="4" fill={PAINT.ink} />
    <circle cx="259" cy="90" r="4" fill={PAINT.ink} />
    <Balloon x={222} y={44} tone={PAINT.pink} />
    <Balloon x={282} y={52} s={0.9} tone={PAINT.teal} />
  </Land>
);

const pet = (
  <Land sun={[322, 24]}>
    <Cloud x={110} y={30} />
    <Tree x={130} s={1.3} />
    <Tree x={330} s={1.2} />
    <path d="M250 92V68l19-15 19 15v24Z" fill={PAINT.wood} />
    <path d="M245 69l24-20 24 20-3 3-21-17-21 17Z" fill={PAINT.red} />
    <path d="M261 92V79a8 8 0 0 1 16 0v13Z" fill={PAINT.ink} />
    <Dog x={218} y={95} s={1.9} />
    <Dog x={172} y={95} s={1.3} tone={PAINT.stone} />
    <path d="M299 95a9 5 0 0 1 18 0Z" fill={PAINT.blue} />
  </Land>
);

const wedding = (
  <Land sky={PAINT.dawn} sun={[56, 30]}>
    <Cloud x={130} y={30} />
    <Pine x={104} s={1.1} />
    <Pine x={334} s={1.3} />
    <Tree x={304} s={1.1} tone={PAINT.pink} light={PAINT.white} />
    <Tree x={146} s={1.1} tone={PAINT.pink} light={PAINT.white} />
    <path d="M190 92V52a34 34 0 0 1 68 0v40" stroke={PAINT.white} strokeWidth="5" fill="none" />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <circle
        key={i}
        cx={224 - Math.cos((i / 6) * Math.PI) * 34}
        cy={52 - Math.sin((i / 6) * Math.PI) * 34}
        r="5.500"
        fill={i % 2 === 0 ? PAINT.pink : PAINT.white}
      />
    ))}
    <Person x={214} y={93} s={1.35} top={PAINT.ink} look={1} />
    <Person x={236} y={93} s={1.3} top={PAINT.white} look={0} />
    <path d="M225 93l5-14h12l6 14Z" fill={PAINT.white} />
    <Heart x={225} y={46} />
  </Land>
);

const work = (
  <Land sky={PAINT.day} sun={[52, 26]}>
    <Cloud x={120} y={26} />
    <Tower x={100} w={30} h={42} wall={PAINT.rose} />
    <Tower x={136} w={36} h={62} wall={PAINT.steel} />
    <Tower x={178} w={30} h={48} wall={PAINT.butter} />
    <Tower x={236} w={38} h={72} wall={PAINT.cream} />
    <Tower x={280} w={32} h={54} wall={PAINT.steel} />
    <Tower x={318} w={40} h={40} wall={PAINT.brick} />
    <path
      d="M221 88V26h-34M221 26h22M221 18l-30 8M221 18l20 8M221 18v8M196 26v13"
      stroke={PAINT.goldDark}
      strokeWidth="2.200"
      fill="none"
    />
    <path d="M191 39h10v6h-10Z" fill={PAINT.red} />
    <Road />
    <Person x={210} y={93} s={1.1} top={PAINT.blue} look={2} />
    <path d="M217 83h9v7h-9Z" fill={PAINT.door} />
    <Car x={292} y={97} tone={PAINT.gold} />
  </Land>
);

const money = (
  <Land sun={[322, 22]}>
    <Cloud x={110} y={30} />
    <Tree x={132} s={1.1} />
    <Tree x={326} s={1.2} />
    <path d="M166 88V56h88v32Z" fill={PAINT.stone} />
    <path d="M160 56l50-26 50 26Z" fill={PAINT.cream} />
    <path d="M160 56h100v4H160Z" fill={PAINT.white} />
    <path d="M172 60h8v26h-8ZM190 60h8v26h-8ZM222 60h8v26h-8ZM240 60h8v26h-8Z" fill={PAINT.white} />
    <path d="M203 88V68h14v20Z" fill={PAINT.door} />
    <path d="M160 86h100v5H160Z" fill={PAINT.pavement} />
    <circle cx="210" cy="46" r="6.500" fill={PAINT.gold} />
    <Coins x={280} y={96} s={1.3} count={5} />
    <Coins x={304} y={97} s={1.3} count={3} />
    <Coins x={146} y={97} s={1.3} count={2} />
  </Land>
);

const study = (
  <Land sun={[60, 26]}>
    <Cloud x={130} y={28} />
    <Tree x={128} s={1.1} />
    <Tree x={342} s={1.2} />
    <path d="M156 88V54h140v34Z" fill={PAINT.brick} />
    <path d="M156 54l8-10h124l8 10Z" fill={PAINT.roofDark} />
    <path
      d="M164 62h7v10h-7ZM178 62h7v10h-7ZM267 62h7v10h-7ZM281 62h7v10h-7ZM164 76h7v9h-7ZM178 76h7v9h-7ZM267 76h7v9h-7ZM281 76h7v9h-7Z"
      fill={PAINT.glassLight}
    />
    <path d="M196 88V52l30-16 30 16v36Z" fill={PAINT.cream} />
    <path d="M201 56h6v30h-6ZM213 56h6v30h-6ZM233 56h6v30h-6ZM245 56h6v30h-6Z" fill={PAINT.white} />
    <path d="M221 88V70h10v18Z" fill={PAINT.door} />
    <path d="M217 38V20h18v18ZM214 20l12-12 12 12Z" fill={PAINT.roofTeal} />
    <circle cx="226" cy="28" r="5" fill={PAINT.white} />
    <path d="M226 25v3.500h2.500" stroke={PAINT.ink} strokeWidth="1.200" fill="none" />
    <Person x={306} y={95} s={1.2} top={PAINT.purple} look={2} hat={PAINT.ink} />
    <path d="M136 95v-5h26v5ZM139 90v-5h24v5ZM137 85v-5h22v5Z" fill={PAINT.blue} />
    <path d="M139 90v-5h24v5Z" fill={PAINT.gold} />
  </Land>
);

const hobby = (
  <Land sun={[320, 24]}>
    <Cloud x={120} y={30} />
    <Pine x={112} s={1} />
    <Tree x={332} s={1.3} />
    <Person x={180} y={94} s={1.35} top={PAINT.red} look={1} />
    <path d="M206 94l10-40 10 40M216 54v-6" stroke={PAINT.wood} strokeWidth="2.500" fill="none" />
    <path d="M200 56h34v25h-34Z" fill={PAINT.white} />
    <path d="M203 78l9-11 7 6 6-8 6 13Z" fill={PAINT.teal} />
    <circle cx="224" cy="62" r="3" fill={PAINT.gold} />
    <path d="M266 22l13 15-13 20-13-20Z" fill={PAINT.purple} />
    <path d="M266 22v35l13-20Z" fill={PAINT.gold} />
    <path d="M266 57q-10 12 4 20t10 17" stroke={PAINT.white} strokeWidth="1.300" fill="none" />
    <path d="M128 95h34v-9h-34Z" fill={PAINT.wood} />
    <circle cx="134" cy="82" r="5" fill={PAINT.pink} />
    <circle cx="145" cy="80" r="5" fill={PAINT.gold} />
    <circle cx="156" cy="82" r="5" fill={PAINT.red} />
  </Land>
);

const together = (
  <Land sun={[320, 24]}>
    <Cloud x={130} y={30} />
    <Tree x={124} s={1.2} />
    <Tree x={322} s={1.3} />
    <path d="M176 90V54h4v36ZM262 90V54h4v36Z" fill={PAINT.wood} />
    <path d="M168 56l8-16h90l8 16Z" fill={PAINT.red} />
    <path d="M183 56l5-16h12l-2 16ZM213 56v-16h13v16ZM243 56l-3-16h13l5 16Z" fill={PAINT.white} />
    <path d="M178 90V74h86v16Z" fill={PAINT.butter} />
    <Person x={204} y={86} s={1.2} top={PAINT.teal} look={2} />
    <Person x={240} y={86} s={1.2} top={PAINT.purple} look={0} />
    <path d="M176 78h90v14h-90Z" fill={PAINT.wood} />
    <path d="M176 78h90v3h-90Z" fill={PAINT.butter} />
    <Heart x={222} y={64} s={0.8} tone={PAINT.gold} />
    <Person x={292} y={95} s={1.3} top={PAINT.gold} look={1} isCheering />
  </Land>
);

const retirement = (
  <>
    <path d="M0 0h360v100H0Z" fill={PAINT.dusk} />
    <circle cx="226" cy="54" r="30" fill={PAINT.white} opacity="0.25" />
    <circle cx="226" cy="54" r="21" fill={PAINT.sun} />
    <Cloud x={120} y={30} />
    <path d="M0 56h360v44H0Z" fill={PAINT.sea} />
    <path
      d="M206 60h40M198 65h54M210 70h34"
      stroke={PAINT.sun}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path d="M0 100V88q90-16 190-8t170-6v26Z" fill={PAINT.sand} />
    <path d="M146 64h22l-4 6h-15Z" fill={PAINT.white} />
    <path d="M157 62V36l14 26ZM155 62V42l-10 20Z" fill={PAINT.red} />
    <path d="M318 90q-8-24 2-46" stroke={PAINT.trunk} strokeWidth="4.500" fill="none" />
    <path
      d="M320 46q-20-10-30 6 14-6 30-6-10 4-14 18 10-10 14-18 4 10 12 16 0-12-12-16 18-4 28 8-6-18-28-8Z"
      fill={PAINT.pine}
    />
    <path
      d="M262 94l24-18M258 94h28M286 76l6 18"
      stroke={PAINT.wood}
      strokeWidth="2.500"
      fill="none"
    />
    <path d="M262 91l22-17 3 3-20 16Z" fill={PAINT.teal} />
    <path d="M236 95V58" stroke={PAINT.white} strokeWidth="2" />
    <path d="M212 64a24 18 0 0 1 48 0Z" fill={PAINT.red} />
    <path d="M226 64a10 18 0 0 1 20 0Z" fill={PAINT.white} />
  </>
);

const bill = (
  <>
    <path d="M0 0h360v100H0Z" fill={PAINT.butter} />
    <path d="M0 80h360v20H0Z" fill={PAINT.wood} />
    <path d="M0 80h360v3H0Z" fill={PAINT.door} opacity="0.35" />
    <path d="M270 12h62v44h-62Z" fill={PAINT.white} />
    <path d="M274 16h25v36h-25ZM303 16h25v36h-25Z" fill={PAINT.day} />
    <path d="M176 88l7-58 5 3 5-3 5 3 5-3 5 3 5-3-6 58Z" fill={PAINT.paper} />
    <path
      d="M187 42h18M186 50h18M185 58h12M184 72h18"
      stroke={PAINT.ink}
      strokeWidth="2"
      opacity="0.55"
    />
    <path d="M222 91l3-34h30l3 34Z" fill={PAINT.ink} />
    <path d="M228 61h24l.6 8h-25.200Z" fill={PAINT.leafLight} />
    <path
      d="M229 74h5v4h-5ZM238 74h5v4h-5ZM247 74h5v4h-5ZM228 82h5v4h-5ZM238 82h5v4h-5ZM247 82h5v4h-5Z"
      fill={PAINT.white}
    />
    <path d="M284 90V72a10 10 0 0 1 20 0v18Z" fill={PAINT.red} />
    <path d="M304 76a7 7 0 0 1 0 12" stroke={PAINT.red} strokeWidth="3.500" fill="none" />
    <Coins x={148} y={92} s={1.3} count={3} />
    <path d="M100 90l44-14 6 14Z" fill={PAINT.paper} opacity="0.8" />
  </>
);

const fair = (
  <Land sky={PAINT.night} far="#5b6bb0" near="#3f7a5a">
    {[
      [96, 22],
      [140, 34],
      [186, 18],
      [300, 20],
      [334, 38],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.500" fill={PAINT.white} />
    ))}
    <path d="M222 90l18-40 18 40" stroke={PAINT.white} strokeWidth="3" fill="none" />
    <circle cx="240" cy="50" r="33" stroke={PAINT.gold} strokeWidth="3" fill="none" />
    <path
      d="M240 17v66M207 50h66M216.700 26.700l46.600 46.600M263.300 26.700l-46.600 46.600"
      stroke={PAINT.white}
      strokeWidth="1.200"
      opacity="0.8"
    />
    {Array.from({ length: 8 }, (_, i) => i).map((i) => {
      const angle = (i / 8) * Math.PI * 2;
      const tones = [PAINT.red, PAINT.gold, PAINT.teal, PAINT.pink];
      return (
        <circle
          key={i}
          cx={240 + Math.cos(angle) * 33}
          cy={50 + Math.sin(angle) * 33}
          r="5"
          fill={tones[i % tones.length]}
        />
      );
    })}
    <path d="M136 92V72h50v20Z" fill={PAINT.white} />
    <path d="M130 73l31-24 31 24Z" fill={PAINT.red} />
    <path d="M150 73l11-24 11 24Z" fill={PAINT.white} />
    <path d="M288 92V76h42v16Z" fill={PAINT.butter} />
    <path d="M283 77l26-19 26 19Z" fill={PAINT.teal} />
    <Bunting x0={186} x1={288} y={58} />
    <Person x={208} y={96} s={1.1} top={PAINT.gold} look={1} isCheering />
  </Land>
);

const fork = (
  <Land sun={[322, 22]}>
    <Cloud x={130} y={30} />
    <Pine x={116} s={1.1} />
    <Pine x={334} s={1.1} />
    <Tree x={226} y={80} s={0.9} />
    <path
      d="M196 100q10-22 0-28t-58-10l4-2q66 2 82 12 14-12 70-14l2 2q-46 6-52 16t6 24Z"
      fill={PAINT.road}
    />
    <path d="M224 98V84" stroke={PAINT.line} strokeWidth="1.600" strokeDasharray="5 4" />
    <path d="M273 94V44h4v50Z" fill={PAINT.wood} />
    <path d="M276 46h32l7 6-7 6h-32Z" fill={PAINT.red} />
    <path d="M274 62h-30l-7 6 7 6h30Z" fill={PAINT.blue} />
    <Car x={222} y={99} s={0.7} tone={PAINT.gold} />
  </Land>
);

const dream = (
  <Land sky={PAINT.night} far="#5b6bb0" near="#3d6f73">
    {[
      [84, 20],
      [120, 40],
      [170, 20],
      [214, 32],
      [330, 24],
      [292, 16],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.600" fill={PAINT.white} />
    ))}
    <path d="M150 26l46 18-44-10Z" fill={PAINT.white} opacity="0.6" />
    <path
      d="M200 38l2.600 5.600 6.200.7-4.600 4.200 1.300 6.100-5.500-3.100-5.500 3.100 1.300-6.100-4.600-4.200 6.200-.7Z"
      fill={PAINT.gold}
    />
    <path d="M272 66c-14-10-19-18-19-27a19 19 0 0 1 38 0c0 9-5 17-19 27Z" fill={PAINT.red} />
    <path d="M272 66c-6-10-8-18-8-27 0-10 3-19 8-19s8 9 8 19c0 9-2 17-8 27Z" fill={PAINT.gold} />
    <path d="M267 72h10v7h-10Z" fill={PAINT.wood} />
    <path d="M266 62l2 10M278 62l-2 10" stroke={PAINT.white} strokeWidth="1" />
    <Pine x={116} s={1.1} />
    <Pine x={326} s={1.2} />
    <Person x={176} y={95} s={1.3} top={PAINT.gold} look={0} isCheering />
  </Land>
);

const journey = (
  <Land sun={[320, 24]}>
    <Cloud x={120} y={30} />
    <Cloud x={250} y={24} s={0.8} />
    <path d="M150 74l34-46 34 46Z" fill={PAINT.steel} />
    <path d="M173 43l11-15 11 15-6-2-5 5-5-5Z" fill={PAINT.white} />
    <path d="M196 76l26-34 28 34Z" fill={PAINT.glass} />
    <path d="M213 54l9-12 9.500 12-5-1.500-4.500 3.500-4-3.500Z" fill={PAINT.white} />
    <Home x={296} y={86} s={0.8} wall={PAINT.butter} />
    <Tree x={262} s={1} />
    <Tree x={132} s={1.2} />
    <Tree x={334} s={1.1} />
    <Road />
    <Car x={208} y={97} s={1.25} />
  </Land>
);

const party = (
  <Land sun={[322, 22]}>
    <Cloud x={110} y={26} />
    <Tree x={118} s={1.2} />
    <Tree x={340} s={1.2} />
    <path d="M176 92V68h74v24Z" fill={PAINT.white} />
    <path d="M166 70l47-32 47 32Z" fill={PAINT.purple} />
    <path d="M196 70l17-32 17 32Z" fill={PAINT.white} />
    <path d="M204 92V76h18v16Z" fill={PAINT.ink} opacity="0.35" />
    <Bunting x0={122} x1={213} y={34} />
    <Bunting x0={213} x1={330} y={34} />
    <Person x={274} y={95} s={1.25} top={PAINT.teal} look={2} isCheering />
    <Person x={298} y={95} s={1.25} top={PAINT.red} look={0} isCheering />
    <Person x={152} y={95} s={1.25} top={PAINT.gold} look={1} isCheering />
    <Balloon x={262} y={60} tone={PAINT.pink} />
    <Balloon x={314} y={62} tone={PAINT.gold} />
  </Land>
);

const summit = (
  <Land sun={[70, 26]}>
    <Cloud x={130} y={34} />
    <path d="M160 90l64-66 64 66Z" fill={PAINT.steel} />
    <path d="M224 24l64 66h-52Z" fill={PAINT.white} opacity="0.25" />
    <path d="M205 44l19-20 19 20-8-3-5 6-6-5-6 6-5-7Z" fill={PAINT.white} />
    <path d="M223 26V4h2.500v22Z" fill={PAINT.ink} />
    <path d="M225 5h20l-5 6 5 6h-20Z" fill={PAINT.red} />
    <Pine x={150} s={1} />
    <Pine x={292} s={1.2} />
    <Pine x={320} s={0.9} />
    <Person x={254} y={94} s={1.2} top={PAINT.gold} look={1} isCheering />
  </Land>
);

const trend = (
  <Land sun={[60, 26]}>
    <Cloud x={130} y={28} />
    <Tower x={112} w={34} h={48} wall={PAINT.rose} />
    <Tower x={152} w={28} h={60} wall={PAINT.cream} />
    <Tower x={300} w={40} h={62} wall={PAINT.steel} />
    <Road />
    <path d="M206 88V70h4v18ZM270 88V70h4v18Z" fill={PAINT.ink} />
    <path d="M192 24h96v48h-96Z" fill={PAINT.white} />
    <path d="M196 28h88v40h-88Z" fill={PAINT.night} />
    <path
      d="M204 60l16-12 12 7 18-16 10 6 12-12"
      stroke={PAINT.gold}
      strokeWidth="3"
      fill="none"
      strokeLinejoin="round"
    />
    <path d="M264 31h12v12Z" fill={PAINT.gold} />
    <Person x={184} y={95} s={1.2} top={PAINT.red} look={2} />
  </Land>
);

const lake = (
  <Land sun={[322, 22]}>
    <Cloud x={130} y={28} />
    <path d="M110 80q70-14 150-6t100 0v26H110Z" fill={PAINT.sea} />
    <path
      d="M150 84h30M210 80h40M190 92h44M290 86h30"
      stroke={PAINT.seaLight}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <Pine x={120} y={82} s={1.1} />
    <Pine x={142} y={80} s={0.9} />
    <Home x={318} y={82} s={0.9} wall={PAINT.wood} roof={PAINT.pine} />
    <path d="M214 86h30l-5 7h-20Z" fill={PAINT.white} />
    <path d="M229 84V46l20 38ZM226 84V54l-14 30Z" fill={PAINT.red} />
  </Land>
);

const wind = (
  <Land sun={[60, 26]}>
    <Cloud x={150} y={26} />
    {[
      [176, 1],
      [240, 1.25],
      [312, 0.95],
    ].map(([x, s]) => (
      <g key={x} transform={`translate(${x} 86) scale(${s})`}>
        <path d="M-2 0-1-46H1L2 0Z" fill={PAINT.white} />
        <path
          d="M0-46 3-68 0-72-3-66ZM0-46l18 13 5 0-4-5ZM0-46l-20 9-4 4 6 1Z"
          fill={PAINT.white}
        />
        <circle cx="0" cy="-46" r="2.600" fill={PAINT.steel} />
      </g>
    ))}
    <path d="M190 96l8-14h28l-6 14ZM256 97l8-14h28l-6 14Z" fill={PAINT.night} />
    <path
      d="M204 82l-7 14M213 82l-7 14M270 83l-7 14M279 83l-7 14"
      stroke={PAINT.steel}
      strokeWidth="1"
    />
    <Tree x={130} s={1.1} />
    <Tree x={344} s={1.1} />
  </Land>
);

export const SCENES = {
  home,
  family,
  child,
  pet,
  wedding,
  work,
  money,
  study,
  hobby,
  together,
  retirement,
  bill,
  fair,
  fork,
  dream,
  journey,
  party,
  summit,
  trend,
  lake,
  wind,
} satisfies Record<string, ReactNode>;

export type SceneName = keyof typeof SCENES;
