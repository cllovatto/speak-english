/**
 * One small animated scene per mission, drawn in a 240 × 120 box.
 *
 * Flat vector art kept to a vocabulary of classes: `f-*` fills, `s-*` strokes, `a-*`
 * loops, `o-*` pivots and `d*` phase offsets. Colours are only ever custom properties,
 * derived from the page palette, so a scene follows the theme and dark mode with the
 * rest of the page. Animations move only transform and opacity, which the compositor
 * runs without layout, because a phone draws these while the student is typing.
 *
 * An animated element never carries a `transform` attribute: the CSS transform an
 * animation sets replaces it outright, so the element would jump to the origin. Placing
 * is done by a static wrapping <g> instead.
 *
 * Whether a scene plays, and whether it moves at all under reduced motion, is the
 * se-scene element's business; nothing here starts on its own.
 */

import { css, svg, type SVGTemplateResult } from 'lit';

/** Place static or animated content without putting a transform on the animated element. */
const at = (x: number, y: number, content: SVGTemplateResult): SVGTemplateResult =>
  svg`<g transform="translate(${x} ${y})">${content}</g>`;

const HEART = 'M0 4a4 4 0 0 1 8 0a4 4 0 0 1 8 0q0 6-8 11q-8-5-8-11z';
const STAR = 'M0-8l2.4 5 5.4.8-4 3.8 1 5.4L0 4.4-4.8 7l1-5.4-4-3.8 5.4-.8z';
const SPARKLE = 'M0-6L1.5-1.5L6 0L1.5 1.5L0 6L-1.5 1.5L-6 0L-1.5-1.5Z';

const heart = (x: number, y: number, cls: string): SVGTemplateResult =>
  at(x, y, svg`<path class="${cls}" d="${HEART}" />`);
const star = (x: number, y: number, cls: string): SVGTemplateResult =>
  at(x, y, svg`<path class="${cls}" d="${STAR}" />`);
const sparkle = (x: number, y: number, cls: string): SVGTemplateResult =>
  at(x, y, svg`<path class="${cls}" d="${SPARKLE}" />`);

const ground = svg`<rect class="f-ground" x="0" y="96" width="240" height="24" />`;
const grass = svg`<rect class="f-grass" x="0" y="96" width="240" height="24" />`;

/* A dachshund facing right, about 106 × 38 from its origin, shared by the dog missions. */
const dachshund = svg`
  <path class="s-dog a-wag o-r" d="M14 16q-10-4-16-12" />
  <rect class="f-dog2" x="18" y="26" width="7" height="12" rx="3" />
  <rect class="f-dog2" x="28" y="26" width="7" height="12" rx="3" />
  <rect class="f-dog2" x="60" y="26" width="7" height="12" rx="3" />
  <rect class="f-dog2" x="70" y="26" width="7" height="12" rx="3" />
  <rect class="f-dog" x="10" y="8" width="72" height="22" rx="11" />
  <ellipse class="f-dog" cx="86" cy="10" rx="12" ry="10" />
  <ellipse class="f-dog" cx="98" cy="15" rx="9" ry="6" />
  <circle class="f-ink" cx="105" cy="13" r="2.4" />
  <circle class="f-ink" cx="89" cy="7" r="1.8" />
  <ellipse class="f-dog2 a-sway o-t" cx="80" cy="14" rx="5" ry="9" />
`;

export const SCENES: readonly SVGTemplateResult[] = [
  /* 01 · My favorite video game: a controller bobs, its buttons blink in turn, hearts float. */
  svg`
    ${ground}
    ${heart(30, 22, 'f-red a-float')}
    ${heart(194, 30, 'f-pink a-float d3')}
    <g class="a-bob">
      <path class="f-primary" d="M78 44q0-12 14-12h56q14 0 14 12l8 32q3 14-9 14q-7 0-12-9l-5-7h-48l-5 7q-5 9-12 9q-12 0-9-14z" />
      <rect class="f-cloud" x="91" y="50" width="22" height="7" rx="2" />
      <rect class="f-cloud" x="98.5" y="42.5" width="7" height="22" rx="2" />
      <circle class="f-sun a-blink" cx="148" cy="45" r="5" />
      <circle class="f-red a-blink d1" cx="158" cy="54" r="5" />
      <circle class="f-blue a-blink d2" cx="138" cy="54" r="5" />
      <circle class="f-success a-blink d3" cx="148" cy="63" r="5" />
      <rect class="f-ink" x="114" y="62" width="12" height="4" rx="2" />
    </g>
  `,

  /* 02 · My perfect Minecraft house: a blocky house on a hill, smoke puffing from the chimney. */
  svg`
    <circle class="f-sun a-pulse" cx="206" cy="24" r="12" />
    <rect class="f-trunk" x="0" y="94" width="240" height="26" />
    <rect class="f-grass" x="0" y="88" width="240" height="8" />
    <rect class="f-grass" x="56" y="66" width="128" height="24" />
    <rect class="f-sand" x="84" y="36" width="72" height="30" />
    <path class="f-red" d="M78 38h84v-8h-10v-8h-10v-8h-44v8h-10v8h-10z" />
    <rect class="f-rock" x="140" y="12" width="10" height="14" />
    <rect class="f-cloud a-steam" x="141" y="2" width="8" height="8" />
    <rect class="f-cloud a-steam d4" x="143" y="0" width="6" height="6" />
    <rect class="f-trunk" x="114" y="48" width="12" height="18" />
    <rect class="f-water" x="92" y="44" width="12" height="10" />
    <rect class="f-water" x="136" y="44" width="12" height="10" />
    <rect class="f-leaf" x="62" y="54" width="12" height="12" />
    <rect class="f-leaf" x="166" y="56" width="10" height="10" />
  `,

  /* 03 · The coolest dinosaur: a big theropod stomps in place beside a swaying palm. */
  svg`
    ${ground}
    <g class="a-sway o-b">
      <rect class="f-trunk" x="196" y="50" width="6" height="48" rx="3" />
      <path class="f-leaf" d="M199 52q-24-6-30 8q14-10 30-8zM199 52q24-6 30 8q-14-10-30-8zM199 52q-6-20 8-24q-6 12-8 24z" />
    </g>
    <g class="a-stomp o-b">
      <path class="f-primary2" d="M60 70q-30 4-46-4q20 16 50 14z" />
      <rect class="f-primary" x="68" y="76" width="10" height="22" rx="4" />
      <rect class="f-primary" x="88" y="76" width="10" height="22" rx="4" />
      <ellipse class="f-primary2" cx="80" cy="66" rx="30" ry="18" />
      <path class="f-primary2" d="M96 58q8-26 22-30h22q8 0 8 8v6q0 6-6 6h-14q-6 0-10 8l-6 10z" />
      <path class="f-cloud" d="M128 48l3 4 3-4 3 4 3-4z" />
      <circle class="f-ink" cx="132" cy="34" r="2.5" />
      <rect class="f-primary" x="104" y="66" width="10" height="4" rx="2" />
      <circle class="f-primary" cx="72" cy="56" r="4" />
      <circle class="f-primary" cx="86" cy="52" r="3" />
    </g>
  `,

  /* 04 · My dream gaming setup: a glowing monitor, pulsing speakers, an LED strip in three colours. */
  svg`
    ${ground}
    <rect class="f-trunk" x="40" y="74" width="160" height="6" rx="2" />
    <rect class="f-trunk" x="48" y="80" width="5" height="18" />
    <rect class="f-trunk" x="187" y="80" width="5" height="18" />
    <rect class="f-purple a-blink" x="54" y="81" width="42" height="2" />
    <rect class="f-blue a-blink d1" x="98" y="81" width="42" height="2" />
    <rect class="f-pink a-blink d2" x="142" y="81" width="42" height="2" />
    <rect class="f-ink" x="78" y="24" width="84" height="46" rx="4" />
    <rect class="f-screen" x="82" y="28" width="76" height="38" rx="2" />
    <path class="f-glow a-blink d3" d="M86 62l16-16 12 10 10-8 18 14z" />
    <rect class="f-ink" x="114" y="70" width="12" height="4" />
    <rect class="f-muted" x="96" y="70" width="48" height="4" rx="1" />
    <rect class="f-primary" x="54" y="48" width="16" height="26" rx="3" />
    <circle class="f-sun a-pulse" cx="62" cy="64" r="5" />
    <rect class="f-primary" x="170" y="48" width="16" height="26" rx="3" />
    <circle class="f-sun a-pulse d2" cx="178" cy="64" r="5" />
  `,

  /* 05 · A day in the life of my dog: a trotting dachshund, its food bowl, a bed breathing out Zs. */
  svg`
    ${ground}
    <circle class="f-sun a-rise" cx="30" cy="28" r="12" />
    <path class="f-red" d="M146 90h30l-4 8h-22z" />
    <ellipse class="f-trunk" cx="161" cy="90" rx="13" ry="3" />
    <ellipse class="f-purple" cx="210" cy="96" rx="24" ry="7" />
    <path class="s-ink a-steam" d="M204 76h8l-8 8h8" />
    <path class="s-thin a-steam d4" d="M216 66h6l-6 6h6" />
    ${at(26, 58, svg`<g class="a-bob-fast">${dachshund}</g>`)}
  `,

  /* 06 · Why dachshunds are awesome: a crowned dachshund wags, hearts rise, a bone bobs. */
  svg`
    ${grass}
    ${at(64, 58, dachshund)}
    <path class="f-sun a-bob" d="M141 52l2-10 5 5 4-7 4 7 5-5 2 10z" />
    ${heart(178, 22, 'f-red a-float')}
    ${heart(204, 40, 'f-pink a-float d2')}
    <g class="a-bob d1">
      <rect class="f-cloud" x="26" y="34" width="28" height="6" rx="3" />
      <circle class="f-cloud" cx="26" cy="33" r="4" />
      <circle class="f-cloud" cx="26" cy="41" r="4" />
      <circle class="f-cloud" cx="54" cy="33" r="4" />
      <circle class="f-cloud" cx="54" cy="41" r="4" />
    </g>
  `,

  /* 07 · An animal with a superpower: a caped turtle with a star on its shell flies past a lightning bolt. */
  svg`
    <g class="a-drift">
      <ellipse class="f-cloud" cx="40" cy="30" rx="18" ry="7" />
      <ellipse class="f-cloud" cx="52" cy="25" rx="12" ry="7" />
    </g>
    <path class="s-muted a-blink" d="M24 60h28M32 72h22M28 84h18" />
    <path class="f-sun a-twinkle" d="M206 16l-10 18h8l-6 16 16-22h-8l6-12z" />
    <g class="a-float">
      <path class="f-red a-cape o-r" d="M96 54q-30-6-44 10q20 2 44 4z" />
      <ellipse class="f-pale" cx="100" cy="66" rx="8" ry="4" />
      <ellipse class="f-pale" cx="146" cy="66" rx="8" ry="4" />
      <path class="f-success" d="M92 64q4-26 32-26q28 0 32 26z" />
      <path class="s-primary" d="M104 64l8-16h24l8 16M124 38v10" />
      <ellipse class="f-pale" cx="166" cy="56" rx="12" ry="9" />
      <circle class="f-cloud" cx="170" cy="53" r="3.4" />
      <circle class="f-ink" cx="171" cy="53" r="1.7" />
      <path class="s-primary" style="stroke-width: 2" d="M163 60q4 3 9 0" />
      <path class="f-sun" d="M124 46l2.4 4.8 5.3.8-3.8 3.7.9 5.3-4.8-2.5-4.8 2.5.9-5.3-3.8-3.7 5.3-.8z" />
    </g>
  `,

  /* 08 · My favorite game character: a blocky hero with a sword jumps between spinning coins. */
  svg`
    <rect class="f-trunk" x="0" y="100" width="240" height="20" />
    <rect class="f-grass" x="0" y="94" width="240" height="7" />
    <rect class="f-sun" x="152" y="26" width="18" height="18" rx="2" />
    <rect class="f-trunk" x="159" y="30" width="4" height="10" rx="1" />
    <ellipse class="f-sun a-flip" cx="40" cy="52" rx="7" ry="9" />
    <ellipse class="f-sun a-flip d1" cx="62" cy="40" rx="7" ry="9" />
    <ellipse class="f-sun a-flip d2" cx="196" cy="60" rx="7" ry="9" />
    <g class="a-bounce">
      <rect class="f-ink" x="94" y="80" width="8" height="14" />
      <rect class="f-ink" x="106" y="80" width="8" height="14" />
      <rect class="f-blue" x="92" y="58" width="24" height="22" rx="3" />
      <rect class="f-skin" x="94" y="38" width="20" height="20" rx="3" />
      <rect class="f-ink" x="94" y="36" width="20" height="6" rx="2" />
      <rect class="f-ink" x="99" y="46" width="3" height="4" />
      <rect class="f-ink" x="106" y="46" width="3" height="4" />
      <rect class="f-metal" x="120" y="44" width="4" height="24" rx="1" />
      <rect class="f-trunk" x="116" y="64" width="12" height="3" />
    </g>
  `,

  /* 09 · My weekend routine: an alarm clock rattles on the nightstand while the sun comes up. */
  svg`
    ${ground}
    <rect class="f-cloud" x="150" y="12" width="70" height="52" rx="4" />
    <rect class="f-water" x="154" y="16" width="62" height="44" />
    <circle class="f-sun a-rise" cx="185" cy="46" r="10" />
    <path class="s-cloud" d="M185 16v44M154 38h62" />
    <rect class="f-trunk" x="16" y="56" width="10" height="40" rx="3" />
    <rect class="f-purple" x="20" y="74" width="100" height="18" rx="4" />
    <rect class="f-cloud" x="28" y="64" width="24" height="12" rx="6" />
    <rect class="f-blue" x="52" y="68" width="68" height="14" rx="5" />
    <rect class="f-trunk" x="130" y="76" width="26" height="20" />
    <g class="a-shake o-b">
      <circle class="f-red" cx="135" cy="54" r="3" />
      <circle class="f-red" cx="151" cy="54" r="3" />
      <circle class="f-red" cx="143" cy="64" r="10" />
      <circle class="f-cloud" cx="143" cy="64" r="7" />
      <path class="s-thin" d="M143 64v-5M143 64h4" />
    </g>
  `,

  /* 10 · Three things I can't live without: a phone, headphones and a ball bob on a shelf, one after another. */
  svg`
    <rect class="f-trunk" x="20" y="84" width="200" height="6" rx="2" />
    <rect class="f-trunk" x="40" y="90" width="5" height="10" />
    <rect class="f-trunk" x="195" y="90" width="5" height="10" />
    <g class="a-bob">
      <rect class="f-ink" x="44" y="42" width="26" height="42" rx="5" />
      <rect class="f-water" x="47" y="47" width="20" height="30" rx="2" />
      <circle class="f-muted" cx="57" cy="80" r="1.5" />
    </g>
    <g class="a-bob d2">
      <path class="s-primary" d="M101 76v-14a19 19 0 0 1 38 0v14" />
      <rect class="f-primary" x="96" y="66" width="10" height="18" rx="4" />
      <rect class="f-primary" x="134" y="66" width="10" height="18" rx="4" />
    </g>
    <g class="a-bob d4">
      <circle class="f-sun" cx="182" cy="70" r="14" />
      <path class="s-thin" d="M168 70h28M182 56q8 14 0 28M182 56q-8 14 0 28" />
    </g>
    ${sparkle(80, 30, 'f-sun a-twinkle d1')}
    ${sparkle(160, 36, 'f-sun a-twinkle d3')}
  `,

  /* 11 · A robot in my house: a friendly robot waves, its antenna and panel lights blink. */
  svg`
    ${ground}
    <rect class="f-red" x="196" y="76" width="18" height="20" rx="3" />
    <path class="f-leaf a-sway o-b" d="M205 78q-14-14-6-30q6 12 6 30zM205 78q12-18 4-34q-8 14-4 34z" />
    <g class="a-bob">
      <path class="s-ink" d="M120 24v-10" />
      <circle class="f-red a-blink" cx="120" cy="12" r="4" />
      <rect class="f-metal" x="100" y="24" width="40" height="28" rx="8" />
      <g class="a-blinkeye">
        <circle class="f-glow" cx="112" cy="38" r="5" />
        <circle class="f-glow" cx="128" cy="38" r="5" />
      </g>
      <rect class="f-metal" x="84" y="58" width="10" height="24" rx="5" />
      <rect class="f-metal a-wave o-b" x="146" y="34" width="10" height="24" rx="5" />
      <rect class="f-metal" x="96" y="54" width="48" height="34" rx="6" />
      <rect class="f-primary" x="108" y="62" width="24" height="12" rx="3" />
      <circle class="f-sun a-blink d1" cx="114" cy="68" r="2.5" />
      <circle class="f-success a-blink d3" cx="126" cy="68" r="2.5" />
      <circle class="f-ink" cx="108" cy="90" r="6" />
      <circle class="f-ink" cx="132" cy="90" r="6" />
    </g>
  `,

  /* 12 · My favorite YouTuber: a camera on a tripod records, a video plays on screen, likes float up. */
  svg`
    ${ground}
    <path class="s-ink" d="M60 60l-16 36M60 60l16 36M60 60v36" />
    <rect class="f-ink" x="40" y="40" width="40" height="22" rx="4" />
    <circle class="f-metal" cx="60" cy="51" r="7" />
    <circle class="f-screen" cx="60" cy="51" r="3.5" />
    <circle class="f-red a-blink" cx="74" cy="45" r="3" />
    <rect class="f-ink" x="130" y="22" width="90" height="58" rx="6" />
    <rect class="f-screen" x="134" y="26" width="82" height="44" rx="3" />
    <path class="f-sun a-pulse" d="M168 38v20l16-10z" />
    <rect class="f-muted" x="138" y="73" width="74" height="3" rx="1.5" />
    <rect class="f-red a-grow o-l" x="138" y="73" width="74" height="3" rx="1.5" />
    <rect class="f-ink" x="170" y="80" width="10" height="16" />
    ${heart(100, 30, 'f-pink a-steam')}
    ${heart(112, 40, 'f-red a-steam d4')}
  `,

  /* 13 · A strange animal: a pufferfish puffs up among swaying seaweed and rising bubbles. */
  svg`
    <rect class="f-water" x="0" y="0" width="240" height="120" />
    <rect class="f-sand" x="0" y="106" width="240" height="14" />
    <path class="f-leaf a-sway o-b" d="M30 110q-8-20 4-40q-4 20 4 40z" />
    <path class="f-leaf a-sway o-b d2" d="M200 110q-10-24 2-46q-2 24 6 46z" />
    <path class="f-leaf a-sway o-b d4" d="M214 110q6-16-2-30q10 12 8 30z" />
    <g class="a-pulse">
      <path class="f-trunk" d="M98 58l-16-10v20z" />
      <circle class="s-spikes" cx="120" cy="58" r="27" />
      <circle class="f-sun" cx="120" cy="58" r="24" />
      <circle class="f-cloud" cx="132" cy="50" r="6" />
      <circle class="f-ink" cx="134" cy="50" r="3" />
      <circle class="f-red" cx="144" cy="62" r="3" />
    </g>
    <circle class="s-cloud a-steam" cx="156" cy="40" r="3" />
    <circle class="s-cloud a-steam d2" cx="162" cy="30" r="2" />
    <circle class="s-cloud a-steam d4" cx="152" cy="24" r="2.5" />
  `,

  /* 14 · My perfect Saturday: someone naps in a hammock swinging between two trees. */
  svg`
    <circle class="f-sun a-pulse" cx="120" cy="22" r="12" />
    <g class="a-drift">
      <ellipse class="f-cloud" cx="60" cy="24" rx="16" ry="6" />
      <ellipse class="f-cloud" cx="70" cy="20" rx="10" ry="6" />
    </g>
    ${grass}
    <rect class="f-trunk" x="40" y="40" width="8" height="58" />
    <circle class="f-leaf" cx="44" cy="36" r="18" />
    <rect class="f-trunk" x="186" y="40" width="8" height="58" />
    <circle class="f-leaf" cx="190" cy="36" r="18" />
    <path class="s-thin" d="M48 58L80 76M186 58L160 76" />
    <g class="a-sway o-t">
      <path class="f-red" d="M78 74q42 26 84 0q-42 14-84 0z" />
      <circle class="f-skin" cx="98" cy="77" r="6" />
      <path class="f-blue" d="M104 80q20 6 46-2q-24 4-46 2z" />
    </g>
  `,

  /* 15 · A world with dinosaurs: a long-neck dinosaur peeks over the city, nodding. */
  svg`
    <rect class="f-muted" x="20" y="50" width="30" height="50" />
    <rect class="f-primary" x="54" y="36" width="26" height="64" />
    <path class="s-windows" d="M60 44v50M74 44v50" />
    <rect class="f-muted" x="172" y="44" width="28" height="56" />
    <rect class="f-primary" x="204" y="60" width="24" height="40" />
    <path class="f-success" d="M84 90q-30 0-50 8q24-2 52 0z" />
    <ellipse class="f-success" cx="120" cy="88" rx="38" ry="15" />
    <g class="a-sway o-b">
      <path class="f-success" d="M134 82q6-40 24-54l8 6q-14 14-20 50z" />
      <ellipse class="f-success" cx="166" cy="28" rx="12" ry="7" />
      <circle class="f-ink" cx="170" cy="26" r="1.8" />
    </g>
    <rect class="f-ink" x="0" y="100" width="240" height="20" />
    <path class="s-road" d="M0 110h240" />
  `,

  /* 16 · My favorite place in Minecraft: a blocky cave where gems glint and a torch flickers. */
  svg`
    <rect class="f-rock" x="0" y="0" width="240" height="120" />
    <path class="f-rock2" d="M0 0h240v20h-40v10h-60v-10h-60v14h-80z" />
    <path class="f-rock2" d="M0 120v-24h50v-8h70v8h50v-12h70v36z" />
    ${at(40, 40, svg`<rect class="f-gem a-twinkle" x="0" y="0" width="10" height="10" />`)}
    ${at(110, 36, svg`<rect class="f-gem a-twinkle d4" x="0" y="0" width="8" height="8" />`)}
    ${at(186, 50, svg`<rect class="f-gem a-twinkle d2" x="0" y="0" width="10" height="10" />`)}
    ${at(206, 74, svg`<rect class="f-sun a-twinkle d1" x="0" y="0" width="8" height="8" />`)}
    <rect class="f-trunk" x="56" y="68" width="22" height="20" />
    <path class="s-thin" d="M56 75h22M67 68v20" />
    <rect class="f-trunk" x="120" y="64" width="5" height="22" />
    <path class="f-sun a-flicker o-b" d="M122.5 48q9 9 0 16q-9-7 0-16z" />
    <path class="f-red a-flicker o-b d2" d="M122.5 55q4 4 0 8q-4-4 0-8z" />
  `,

  /* 17 · An interesting fact about space: a ringed planet, an orbiting moon, twinkling stars. */
  svg`
    <rect class="f-space" x="0" y="0" width="240" height="120" />
    <circle class="f-star a-twinkle" cx="20" cy="20" r="1.6" />
    <circle class="f-star a-twinkle d1" cx="60" cy="96" r="1.6" />
    <circle class="f-star a-twinkle d2" cx="204" cy="18" r="1.6" />
    <circle class="f-star a-twinkle d3" cx="222" cy="96" r="1.6" />
    <circle class="f-star a-twinkle d4" cx="100" cy="12" r="1.4" />
    <circle class="f-star a-twinkle d5" cx="168" cy="106" r="1.4" />
    <circle class="f-purple" cx="120" cy="60" r="24" />
    <path class="s-pink" d="M100 52q20 6 40-2M98 66q22 6 42 0" />
    <ellipse class="s-sun" cx="120" cy="60" rx="40" ry="9" />
    <g class="a-spin">
      <circle class="f-none" cx="120" cy="60" r="48" />
      <circle class="f-cloud" cx="168" cy="60" r="6" />
    </g>
  `,

  /* 18 · My own video game: an arcade cabinet where a pixel ship fires at blinking invaders. */
  svg`
    ${ground}
    <path class="f-primary" d="M80 10h80v20l-6 6v60h6v4h-80v-4h6v-60l-6-6z" />
    <rect class="f-sun" x="86" y="14" width="68" height="10" rx="2" />
    <rect class="f-screen" x="92" y="34" width="56" height="40" rx="2" />
    <rect class="f-pink a-blink" x="100" y="40" width="7" height="5" />
    <rect class="f-pink a-blink d1" x="116.5" y="40" width="7" height="5" />
    <rect class="f-pink a-blink d2" x="133" y="40" width="7" height="5" />
    <rect class="f-sun a-shoot" x="119" y="56" width="2" height="5" />
    <g class="a-drift">
      <path class="f-glow" d="M120 64l-7 6h14z" />
    </g>
    <rect class="f-ink" x="88" y="78" width="64" height="12" />
    <circle class="f-red" cx="104" cy="83" r="3.5" />
    <circle class="f-sun" cx="130" cy="84" r="2.5" />
    <circle class="f-blue" cx="138" cy="84" r="2.5" />
  `,

  /* 19 · Things I'm good at: a trophy glows, a medal swings on its ribbon, sparkles flash. */
  svg`
    ${ground}
    <g class="a-pulse o-b">
      <path class="s-sun" d="M100 36q-12 0-10 10q2 8 12 6M140 36q12 0 10 10q-2 8-12 6" />
      <path class="f-sun" d="M100 30h40v14q0 20-20 20q-20 0-20-20z" />
      <rect class="f-sun" x="116" y="64" width="8" height="12" />
      <rect class="f-trunk" x="104" y="76" width="32" height="12" rx="2" />
      ${star(120, 44, 'f-cloud')}
    </g>
    <g class="a-sway o-t">
      <path class="f-blue" d="M180 18l8 24h8l8-24z" />
      <circle class="f-sun" cx="192" cy="52" r="10" />
      <circle class="f-trunk2" cx="192" cy="52" r="5" />
    </g>
    ${sparkle(50, 30, 'f-sun a-twinkle')}
    ${sparkle(70, 62, 'f-sun a-twinkle d2')}
    ${sparkle(160, 84, 'f-sun a-twinkle d4')}
  `,

  /* 20 · My dream pet: a baby dragon peeks out of its hatching egg, flapping a tiny wing. */
  svg`
    ${grass}
    <ellipse class="f-trunk" cx="120" cy="94" rx="40" ry="8" />
    <g class="a-bob">
      <path class="f-primary2 a-flap o-b" d="M136 60l16-14-2 18z" />
      <ellipse class="f-success" cx="120" cy="56" rx="16" ry="14" />
      <path class="f-sun" d="M108 46l-4-10 8 6zM132 46l4-10-8 6z" />
      <circle class="f-ink" cx="114" cy="54" r="2.5" />
      <circle class="f-ink" cx="126" cy="54" r="2.5" />
      <ellipse class="f-pale" cx="120" cy="62" rx="7" ry="4" />
    </g>
    <path class="f-soft" d="M96 68q0 26 24 26q24 0 24-26l-6 6-6-6-6 6-6-6-6 6-6-6-6 6z" />
    <circle class="f-pink" cx="110" cy="84" r="3" />
    <circle class="f-pink" cx="130" cy="80" r="2.5" />
    ${sparkle(76, 40, 'f-sun a-twinkle d1')}
    ${sparkle(168, 34, 'f-sun a-twinkle d3')}
  `,

  /* 21 · The most dangerous animal: a shark fin patrols the water while a little boat bobs. */
  svg`
    <circle class="f-sun a-pulse" cx="40" cy="24" r="11" />
    <rect class="f-water" x="0" y="60" width="240" height="60" />
    <g class="a-bob d2">
      <path class="f-red" d="M180 58h36l-6 10h-24z" />
      <path class="f-cloud" d="M198 56v-26l14 26z" />
      <rect class="f-ink" x="197" y="30" width="2" height="28" />
    </g>
    <g class="a-patrol">
      <path class="f-rock" d="M110 86q6-26 26-30q-8 14-6 30z" />
      <path class="s-cloud" d="M100 88h44" />
    </g>
    <g class="a-drift">
      <path class="s-cloud" d="M-20 66q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" />
    </g>
    <path class="s-cloud a-drift d3" d="M-20 106q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" />
  `,

  /* 22 · My favorite piece of technology: a tablet pops notifications, the wifi signal pulses. */
  svg`
    ${ground}
    <g class="a-bob">
      <rect class="f-ink" x="80" y="18" width="80" height="86" rx="8" />
      <rect class="f-water" x="86" y="24" width="68" height="72" rx="3" />
      <rect class="f-sun" x="92" y="32" width="12" height="12" rx="3" />
      <rect class="f-red" x="110" y="32" width="12" height="12" rx="3" />
      <rect class="f-success" x="128" y="32" width="12" height="12" rx="3" />
      <rect class="f-purple" x="92" y="48" width="12" height="12" rx="3" />
      <rect class="f-cloud a-pop" x="92" y="66" width="56" height="10" rx="3" />
      <rect class="f-cloud a-pop d3" x="92" y="80" width="56" height="10" rx="3" />
    </g>
    <circle class="f-primary" cx="198" cy="56" r="3.5" />
    <path class="s-primary a-blink" d="M190 48a11 11 0 0 1 16 0" />
    <path class="s-primary a-blink d1" d="M184 42a20 20 0 0 1 28 0" />
    <path class="s-primary a-blink d2" d="M178 36a29 29 0 0 1 40 0" />
  `,

  /* 23 · A secret room in my house: one book tips on the shelf, a hidden door glows, a key floats. */
  svg`
    <rect class="f-soft" x="0" y="0" width="240" height="120" />
    <rect class="f-trunk" x="0" y="100" width="240" height="20" />
    <rect class="f-trunk" x="30" y="22" width="80" height="78" />
    <rect class="f-trunk2" x="34" y="26" width="72" height="34" />
    <rect class="f-trunk2" x="34" y="64" width="72" height="32" />
    <rect class="f-blue" x="40" y="34" width="9" height="26" />
    <rect class="f-success" x="51" y="30" width="9" height="30" />
    <rect class="f-red a-tilt o-bl" x="62" y="32" width="9" height="28" />
    <rect class="f-purple" x="73" y="36" width="9" height="24" />
    <rect class="f-sun" x="44" y="72" width="10" height="24" />
    <rect class="f-primary" x="56" y="76" width="10" height="20" />
    <rect class="f-ink" x="150" y="30" width="44" height="70" />
    <rect class="f-sun a-blink" x="150" y="30" width="16" height="70" />
    <path class="f-trunk" d="M166 30l30-6v82l-30-6z" />
    <circle class="f-sun" cx="188" cy="66" r="2.5" />
    ${at(210, 36, svg`<g class="a-float"><circle class="s-sun" cx="0" cy="0" r="5" /><path class="s-sun" d="M5 0h14M15 0v5M19 0v4" /></g>`)}
  `,

  /* 24 · Life without the internet: the wifi fades out and a kid flies a kite instead. */
  svg`
    <circle class="f-sun a-pulse" cx="216" cy="24" r="11" />
    ${grass}
    <circle class="f-primary" cx="44" cy="52" r="3.5" />
    <path class="s-primary a-blink" d="M36 44a11 11 0 0 1 16 0" />
    <path class="s-primary a-blink d2" d="M30 38a20 20 0 0 1 28 0" />
    <path class="s-primary a-blink d4" d="M24 32a29 29 0 0 1 40 0" />
    <path class="s-red" d="M24 24l40 34" />
    <path class="s-thin" d="M170 54q-30 20-62 26" />
    <g class="a-float">
      <path class="f-red" d="M170 12l16 18-16 22-16-22z" />
      <path class="s-thin" d="M170 12v40M154 30h32" />
      <path class="s-sun" d="M170 52q6 8 0 14t0 14" />
    </g>
    <circle class="f-skin" cx="104" cy="70" r="7" />
    <rect class="f-blue" x="98" y="77" width="12" height="16" rx="4" />
    <path class="s-ink" d="M101 93v4M107 93v4M110 81l-2-6" />
  `,

  /* 25 · A funny thing my pet does: a dachshund chases its own tail, round and round. */
  svg`
    ${ground}
    ${at(78, 38, svg`<g class="a-chase">${dachshund}</g>`)}
    ${sparkle(60, 28, 'f-sun a-twinkle')}
    ${sparkle(190, 30, 'f-sun a-twinkle d2')}
    ${sparkle(200, 70, 'f-sun a-twinkle d4')}
    <ellipse class="f-cloud a-steam" cx="70" cy="92" rx="8" ry="4" />
    <ellipse class="f-cloud a-steam d3" cx="176" cy="92" rx="8" ry="4" />
  `,

  /* 26 · My last gaming adventure: a treasure map, and a chest that creaks open spilling coins. */
  svg`
    ${grass}
    <path class="f-sand" d="M20 40l30-8 30 8 30-8v50l-30 8-30-8-30 8z" />
    <path class="s-dash" d="M30 72q20-22 52-10" />
    <path class="s-red" d="M84 58l8 8M92 58l-8 8" />
    <circle class="f-sun a-pop" cx="158" cy="58" r="5" />
    <circle class="f-sun a-pop d2" cx="172" cy="50" r="5" />
    <circle class="f-sun a-pop d4" cx="186" cy="58" r="5" />
    <rect class="f-trunk" x="140" y="70" width="60" height="28" rx="3" />
    <rect class="f-sun" x="166" y="70" width="8" height="28" />
    <path class="f-trunk2 a-lid o-bl" d="M140 70v-10q0-12 30-12q30 0 30 12v10z" />
  `,

  /* 27 · An invention for dogs: a ball launcher lobs a ball over to a dachshund waiting with its tail going. */
  svg`
    ${grass}
    <rect class="f-metal" x="20" y="64" width="34" height="32" rx="4" />
    <path class="f-primary" d="M44 66l18-14 6 8-18 14z" />
    <circle class="f-success a-blink" cx="30" cy="74" r="3" />
    <rect class="f-red" x="26" y="84" width="20" height="5" rx="2" />
    <circle class="f-sun a-arc" cx="66" cy="54" r="5" />
    ${at(226, 58, svg`<g transform="scale(-1 1)">${dachshund}</g>`)}
  `,

  /* 28 · My favorite prehistoric animal: a crested pterosaur flaps over the mountains. */
  svg`
    <circle class="f-sun a-pulse" cx="204" cy="22" r="10" />
    <path class="f-rock" d="M0 100l40-40 30 26 40-50 50 64z" />
    <path class="f-primary2" d="M120 100l50-44 70 44z" />
    <path class="f-cloud" d="M110 36l-10 12 8-2 6 4z" />
    ${ground}
    <g class="a-float">
      <path class="f-purple a-flap o-b" d="M120 44l-40-20 10 24z" />
      <path class="f-purple a-flap o-b d1" d="M128 44l40-20-10 24z" />
      <ellipse class="f-purple" cx="124" cy="46" rx="14" ry="5" />
      <path class="f-purple" d="M136 44l16-4-14 8zM134 42l-6-10 10 8z" />
      <circle class="f-ink" cx="138" cy="43" r="1.5" />
    </g>
  `,

  /* 29 · Three interesting facts about an animal: an owl blinks on a branch as three facts pop up. */
  svg`
    <path class="f-trunk" d="M20 86h200v6h-200z" />
    <ellipse class="f-leaf" cx="36" cy="84" rx="12" ry="5" />
    <ellipse class="f-leaf" cx="206" cy="84" rx="12" ry="5" />
    <g class="a-sway o-b">
      <ellipse class="f-trunk2" cx="120" cy="62" rx="22" ry="24" />
      <ellipse class="f-soft" cx="120" cy="68" rx="14" ry="15" />
      <path class="f-trunk2" d="M102 44l-4-12 12 8zM138 44l4-12-12 8z" />
      <circle class="f-cloud" cx="111" cy="52" r="8" />
      <circle class="f-cloud" cx="129" cy="52" r="8" />
      <g class="a-blinkeye">
        <circle class="f-ink" cx="111" cy="52" r="4" />
        <circle class="f-ink" cx="129" cy="52" r="4" />
      </g>
      <path class="f-sun" d="M116 58h8l-4 6z" />
      <rect class="f-sun" x="110" y="84" width="7" height="3" rx="1.5" />
      <rect class="f-sun" x="123" y="84" width="7" height="3" rx="1.5" />
    </g>
    <circle class="f-sun a-pop" cx="56" cy="34" r="8" />
    <circle class="f-blue a-pop d2" cx="184" cy="30" r="8" />
    <circle class="f-pink a-pop d4" cx="200" cy="58" r="8" />
  `,

  /* 30 · A school of the future: classroom screens light up, a robot rolls by, a drone hovers. */
  svg`
    ${ground}
    <path class="f-glow" d="M96 34q24-26 48 0z" />
    <rect class="f-primary" x="60" y="34" width="120" height="62" rx="4" />
    <rect class="f-screen" x="70" y="44" width="22" height="14" rx="2" />
    <rect class="f-glow a-blink" x="70" y="44" width="22" height="14" rx="2" />
    <rect class="f-screen" x="148" y="44" width="22" height="14" rx="2" />
    <rect class="f-glow a-blink d2" x="148" y="44" width="22" height="14" rx="2" />
    <rect class="f-glow a-blink d4" x="70" y="66" width="22" height="14" rx="2" />
    <rect class="f-glow a-blink d1" x="148" y="66" width="22" height="14" rx="2" />
    <rect class="f-sun" x="112" y="70" width="16" height="26" rx="8" />
    <g class="a-drift">
      <rect class="f-metal" x="196" y="78" width="16" height="14" rx="3" />
      <rect class="f-metal" x="198" y="68" width="12" height="10" rx="3" />
      <circle class="f-glow" cx="204" cy="73" r="2" />
      <circle class="f-ink" cx="204" cy="94" r="3" />
    </g>
    <g class="a-float">
      <rect class="f-ink" x="26" y="26" width="20" height="5" rx="2" />
      <path class="s-thin" d="M20 22h12M40 22h12M30 26v-4M42 26v-4" />
    </g>
  `,

  /* 31 · My survival kit: a desert island with a swaying palm, a backpack and lapping waves. */
  svg`
    <circle class="f-sun a-pulse" cx="200" cy="24" r="12" />
    <rect class="f-water" x="0" y="70" width="240" height="50" />
    <path class="s-cloud a-drift" d="M-20 100q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" />
    <ellipse class="f-sand" cx="120" cy="78" rx="70" ry="14" />
    <g class="a-sway o-b">
      <path class="f-trunk" d="M100 76q-4-30 10-48l5 2q-12 18-9 46z" />
      <path class="f-leaf" d="M112 28q-24-4-32 10q16-8 32-10zM112 28q24-6 32 8q-16-6-32-8zM112 28q-10-16 2-24q-2 12-2 24zM112 28q14-12 26-6q-14 0-26 6z" />
      <circle class="f-trunk2" cx="110" cy="32" r="3" />
      <circle class="f-trunk2" cx="116" cy="33" r="3" />
    </g>
    <rect class="f-red" x="140" y="58" width="20" height="18" rx="4" />
    <rect class="f-trunk" x="144" y="66" width="12" height="7" rx="2" />
    <path class="s-thin" d="M144 58v-4h12v4" />
  `,

  /* 32 · An amazing place on Earth: a waterfall pours between cliffs under a rainbow, birds glide. */
  svg`
    <path class="s-pink" d="M60 70a60 46 0 0 1 120 0" />
    <path class="s-sun" d="M66 70a54 40 0 0 1 108 0" />
    <rect class="f-rock" x="0" y="40" width="90" height="80" />
    <rect class="f-grass" x="0" y="36" width="90" height="8" />
    <rect class="f-rock" x="150" y="50" width="90" height="70" />
    <rect class="f-grass" x="150" y="46" width="90" height="8" />
    <rect class="f-water" x="90" y="40" width="60" height="80" />
    <path class="s-pour a-pour" d="M100 16v104M118 10v110M136 20v100" />
    <ellipse class="f-cloud a-pulse" cx="120" cy="112" rx="34" ry="8" />
    <g class="a-drift">
      <path class="s-thin" d="M30 16l5 4 5-4M50 24l4 3 4-3" />
    </g>
    <path class="s-thin a-drift d3" d="M190 18l5 4 5-4" />
  `,

  /* 33 · My own superhero: a caped hero flies through the sky, cape rippling. */
  svg`
    <g class="a-drift">
      <ellipse class="f-cloud" cx="44" cy="90" rx="22" ry="7" />
      <ellipse class="f-cloud" cx="200" cy="28" rx="18" ry="6" />
    </g>
    <path class="s-muted a-blink" d="M30 46h30M40 58h24M34 70h20" />
    <g class="a-float">
      <path class="f-red a-cape o-r" d="M110 54l-40-6 10 10-12 6 42 2z" />
      <rect class="f-blue" x="84" y="52" width="22" height="6" rx="3" />
      <rect class="f-red" x="80" y="51" width="8" height="8" rx="2" />
      <rect class="f-blue" x="104" y="50" width="40" height="14" rx="7" />
      <path class="f-sun" d="M124 52l4 5-4 5-4-5z" />
      <rect class="f-blue" x="160" y="58" width="22" height="6" rx="3" />
      <circle class="f-skin" cx="184" cy="61" r="4" />
      <circle class="f-skin" cx="154" cy="52" r="9" />
      <rect class="f-ink" x="147" y="48" width="15" height="4" rx="2" />
    </g>
  `,

  /* 34 · My ideal vacation: a plane crosses the sky over a beach umbrella and a suitcase. */
  svg`
    <circle class="f-sun a-pulse" cx="210" cy="20" r="11" />
    <g class="a-cross">
      <path class="f-cloud" d="M0 30h30l8-6h4l-4 6h10q6 0 6 3t-6 3h-48z" />
      <path class="f-muted" d="M14 33l10 10h6l-6-10z" />
      <circle class="f-blue" cx="36" cy="32" r="1.5" />
      <circle class="f-blue" cx="42" cy="32" r="1.5" />
    </g>
    <rect class="f-water" x="0" y="78" width="240" height="14" />
    <rect class="f-sand" x="0" y="92" width="240" height="28" />
    <rect class="f-cloud" x="60" y="50" width="3" height="46" />
    <path class="f-red a-sway o-b" d="M36 52q25-26 52 0z" />
    <rect class="f-purple" x="150" y="74" width="30" height="22" rx="3" />
    <path class="s-thin" d="M160 74v-5h10v5" />
    <circle class="f-sun" cx="160" cy="84" r="3" />
    <circle class="f-glow" cx="171" cy="88" r="3" />
  `,

  /* 35 · A game I recommend: a game cartridge bobs while five rating stars pop in turn. */
  svg`
    ${ground}
    <g class="a-bob">
      <path class="f-metal" d="M90 40h60v56h-60z" />
      <rect class="f-primary" x="96" y="48" width="48" height="34" rx="3" />
      <path class="f-sun" d="M104 76l10-14 8 8 6-6 10 12z" />
      <circle class="f-cloud" cx="132" cy="56" r="3" />
      <path class="s-thin" d="M98 90h44" />
    </g>
    ${star(64, 22, 'f-sun a-pop')}
    ${star(92, 18, 'f-sun a-pop d1')}
    ${star(120, 16, 'f-sun a-pop d2')}
    ${star(148, 18, 'f-sun a-pop d3')}
    ${star(176, 22, 'f-sun a-pop d4')}
  `,

  /* 36 · A conversation with an alien: an alien waves hello under a hovering saucer. */
  svg`
    <rect class="f-purple" x="0" y="96" width="240" height="24" />
    <path class="f-beam a-blink" d="M174 38h20l18 58h-56z" />
    <g class="a-bob">
      <path class="f-glow" d="M170 30q14-18 28 0z" />
      <ellipse class="f-metal" cx="184" cy="32" rx="26" ry="7" />
      <circle class="f-sun a-blink" cx="168" cy="33" r="2" />
      <circle class="f-sun a-blink d2" cx="184" cy="35" r="2" />
      <circle class="f-sun a-blink d4" cx="200" cy="33" r="2" />
    </g>
    <path class="s-success" d="M100 46l-6-12M116 46l6-12" />
    <circle class="f-sun a-blink" cx="94" cy="32" r="3" />
    <circle class="f-sun a-blink d2" cx="122" cy="32" r="3" />
    <rect class="f-success" x="84" y="68" width="7" height="18" rx="3.5" />
    <rect class="f-success a-wave o-b" x="125" y="52" width="7" height="20" rx="3.5" />
    <path class="f-success" d="M90 96q0-30 18-30q18 0 18 30z" />
    <ellipse class="f-success" cx="108" cy="56" rx="16" ry="13" />
    <ellipse class="f-ink" cx="102" cy="56" rx="4" ry="5" />
    <ellipse class="f-ink" cx="114" cy="56" rx="4" ry="5" />
    <g class="a-pop">
      <rect class="f-cloud" x="36" y="14" width="40" height="22" rx="8" />
      <path class="f-cloud" d="M64 34l8 10-14-10z" />
      <circle class="f-ink" cx="48" cy="25" r="2" />
      <circle class="f-ink" cx="56" cy="25" r="2" />
      <circle class="f-ink" cx="64" cy="25" r="2" />
    </g>
  `,

  /* 37 · My life in 2040: rounded towers blink, a flying car glides across the skyline. */
  svg`
    <rect class="f-primary" x="20" y="30" width="26" height="70" rx="12" />
    <path class="f-primary2" d="M60 100v-80l14-10 14 10v80z" />
    <rect class="f-muted" x="160" y="40" width="30" height="60" rx="4" />
    <rect class="f-primary" x="196" y="20" width="22" height="80" rx="11" />
    <circle class="f-red a-blink" cx="74" cy="6" r="2.5" />
    <circle class="f-red a-blink d3" cx="207" cy="16" r="2.5" />
    <rect class="f-glow a-blink d1" x="28" y="44" width="10" height="40" rx="5" />
    <rect class="f-glow a-blink d4" x="70" y="30" width="8" height="56" rx="4" />
    <rect class="f-glow a-blink d2" x="168" y="50" width="14" height="6" rx="2" />
    <rect class="f-glow a-blink d5" x="168" y="66" width="14" height="6" rx="2" />
    ${ground}
    <g class="a-cross d2">
      <path class="f-red" d="M0 64q4-10 18-10h12q12 0 16 10z" />
      <rect class="f-glow" x="14" y="56" width="16" height="6" rx="3" />
      <ellipse class="f-sun" cx="23" cy="68" rx="14" ry="2" />
    </g>
  `,

  /* 38 · Something cool I learned recently: an open book under a glowing light bulb. */
  svg`
    ${ground}
    <path class="f-cloud" d="M120 96q-20-10-50-6v-40q30-4 50 6z" />
    <path class="f-cloud" d="M120 96q20-10 50-6v-40q-30-4-50 6z" />
    <path class="f-primary" d="M64 94q30-4 56 6q26-10 56-6v4q-30-4-56 6q-26-10-56-6z" />
    <path class="s-muted" d="M78 60q16-2 32 4M78 70q16-2 32 4M132 64q16-6 32-4M132 74q16-6 32-4" />
    <g class="a-bob">
      <circle class="f-sun a-pulse" cx="120" cy="24" r="12" />
      <rect class="f-metal" x="114" y="34" width="12" height="8" rx="2" />
    </g>
    <path class="s-sun a-twinkle" d="M100 24h-6" />
    <path class="s-sun a-twinkle d1" d="M140 24h6" />
    <path class="s-sun a-twinkle d2" d="M106 10l-4-4" />
    <path class="s-sun a-twinkle d3" d="M134 10l4-4" />
  `,

  /* 39 · Humans vs. animals: a kid and a frog jump side by side toward a waving finish flag. */
  svg`
    ${grass}
    <path class="s-road" d="M0 104h240" />
    <rect class="f-ink" x="206" y="30" width="3" height="66" />
    <path class="f-red a-sway o-l" d="M209 30h24l-6 8 6 8h-24z" />
    <g class="a-bounce">
      <circle class="f-skin" cx="80" cy="52" r="8" />
      <rect class="f-sun" x="74" y="60" width="12" height="18" rx="4" />
      <path class="s-ink" d="M77 78l-4 14M83 78l5 14M74 64l-8-8M86 64l8-8" />
    </g>
    <g class="a-bounce d2">
      <path class="f-primary2" d="M136 92l-8 4h12zM164 92l8 4h-12z" />
      <ellipse class="f-success" cx="150" cy="86" rx="14" ry="9" />
      <circle class="f-success" cx="143" cy="76" r="5" />
      <circle class="f-success" cx="157" cy="76" r="5" />
      <circle class="f-ink" cx="143" cy="76" r="2" />
      <circle class="f-ink" cx="157" cy="76" r="2" />
    </g>
    ${sparkle(116, 40, 'f-sun a-twinkle')}
  `,

  /* 40 · My top three video games: three game boxes on a podium while confetti falls. */
  svg`
    ${ground}
    <rect class="f-metal" x="50" y="70" width="46" height="30" />
    <rect class="f-sun" x="97" y="56" width="46" height="44" />
    <rect class="f-trunk2" x="144" y="80" width="46" height="20" />
    <circle class="f-cloud" cx="120" cy="76" r="3" />
    <circle class="f-cloud" cx="69" cy="84" r="3" />
    <circle class="f-cloud" cx="77" cy="84" r="3" />
    <circle class="f-cloud" cx="159" cy="90" r="2.5" />
    <circle class="f-cloud" cx="167" cy="90" r="2.5" />
    <circle class="f-cloud" cx="175" cy="90" r="2.5" />
    <rect class="f-red a-bob d1" x="62" y="44" width="22" height="26" rx="2" />
    <rect class="f-blue a-bob" x="109" y="28" width="22" height="28" rx="2" />
    <rect class="f-purple a-bob d3" x="156" y="56" width="22" height="24" rx="2" />
    <rect class="f-red a-fall" x="30" y="0" width="4" height="7" />
    <rect class="f-sun a-fall d2" x="80" y="0" width="4" height="7" />
    <rect class="f-blue a-fall d4" x="136" y="0" width="4" height="7" />
    <rect class="f-success a-fall d1" x="184" y="0" width="4" height="7" />
    <rect class="f-pink a-fall d3" x="214" y="0" width="4" height="7" />
  `,
];

export const sceneStyles = css`
  :host {
    --scene-sky: #e4f1e8;
    --scene-ground: #b5d9a8;
    --scene-grass: var(--c-success);
    --scene-leaf: var(--c-primary-2);
    --scene-pale: #bfe3b4;
    --scene-trunk: #93602f;
    --scene-trunk-2: #b57a3f;
    --scene-dog: #a35a2a;
    --scene-dog-2: #6e3818;
    --scene-skin: #f1c39a;
    --scene-space: #1c2546;
    --scene-star: #fff3c4;
    --scene-water: #7cc6d6;
    --scene-sun: var(--c-accent);
    --scene-cloud: #ffffff;
    --scene-ink: #1e2a24;
    --scene-primary: var(--c-primary);
    --scene-primary-2: var(--c-primary-2);
    --scene-success: var(--c-success);
    --scene-soft: var(--c-soft);
    --scene-muted: var(--c-muted);
    --scene-red: #e2574c;
    --scene-blue: #4a8fd9;
    --scene-purple: #8b6fd3;
    --scene-pink: #f09ab3;
    --scene-sand: #ecd49c;
    --scene-rock: #8e938a;
    --scene-rock-2: #6c7168;
    --scene-metal: #bcc6c1;
    --scene-screen: #1f2b26;
    --scene-glow: #7eecc0;
    --scene-gem: #4fd6d0;
  }

  @media (prefers-color-scheme: dark) {
    :host {
      --scene-sky: #17302a;
      --scene-ground: #24432f;
      --scene-pale: #7fb88d;
      --scene-trunk: #7a4f27;
      --scene-trunk-2: #96632f;
      --scene-dog: #b86a38;
      --scene-dog-2: #7d4421;
      --scene-skin: #d8a67d;
      --scene-space: #0b1124;
      --scene-water: #2f7c8c;
      --scene-cloud: #dbe6e0;
      --scene-ink: #0b1310;
      --scene-red: #e8695e;
      --scene-blue: #5b9be0;
      --scene-purple: #9a80dd;
      --scene-pink: #e48aa4;
      --scene-sand: #b39a62;
      --scene-rock: #5d635d;
      --scene-rock-2: #434943;
      --scene-metal: #8c9893;
      --scene-screen: #0a110e;
      --scene-glow: #62d6a8;
      --scene-gem: #3fbdb7;
    }
  }

  /* Every part pivots on its own box, so an origin reads as that part's edge, not the canvas's. */
  svg * {
    transform-box: fill-box;
    transform-origin: center;
  }

  .f-ground {
    fill: var(--scene-ground);
  }
  .f-grass {
    fill: var(--scene-grass);
  }
  .f-leaf {
    fill: var(--scene-leaf);
  }
  .f-pale {
    fill: var(--scene-pale);
  }
  .f-trunk {
    fill: var(--scene-trunk);
  }
  .f-trunk2 {
    fill: var(--scene-trunk-2);
  }
  .f-dog {
    fill: var(--scene-dog);
  }
  .f-dog2 {
    fill: var(--scene-dog-2);
  }
  .f-skin {
    fill: var(--scene-skin);
  }
  .f-space {
    fill: var(--scene-space);
  }
  .f-star {
    fill: var(--scene-star);
  }
  .f-water {
    fill: var(--scene-water);
  }
  .f-sun {
    fill: var(--scene-sun);
  }
  .f-cloud {
    fill: var(--scene-cloud);
  }
  .f-ink {
    fill: var(--scene-ink);
  }
  .f-primary {
    fill: var(--scene-primary);
  }
  .f-primary2 {
    fill: var(--scene-primary-2);
  }
  .f-success {
    fill: var(--scene-success);
  }
  .f-soft {
    fill: var(--scene-soft);
  }
  .f-muted {
    fill: var(--scene-muted);
  }
  .f-red {
    fill: var(--scene-red);
  }
  .f-blue {
    fill: var(--scene-blue);
  }
  .f-purple {
    fill: var(--scene-purple);
  }
  .f-pink {
    fill: var(--scene-pink);
  }
  .f-sand {
    fill: var(--scene-sand);
  }
  .f-rock {
    fill: var(--scene-rock);
  }
  .f-rock2 {
    fill: var(--scene-rock-2);
  }
  .f-metal {
    fill: var(--scene-metal);
  }
  .f-screen {
    fill: var(--scene-screen);
  }
  .f-glow {
    fill: var(--scene-glow);
  }
  .f-gem {
    fill: var(--scene-gem);
  }
  .f-none {
    fill: none;
  }
  /* fill-opacity, not opacity, so a blink on the beam still has its own channel to animate. */
  .f-beam {
    fill: var(--scene-glow);
    fill-opacity: 0.35;
  }

  :where(
    .s-ink,
    .s-thin,
    .s-cloud,
    .s-sun,
    .s-red,
    .s-primary,
    .s-muted,
    .s-dog,
    .s-success,
    .s-pink,
    .s-dash,
    .s-windows,
    .s-road,
    .s-pour,
    .s-spikes
  ) {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .s-ink {
    stroke: var(--scene-ink);
    stroke-width: 3;
  }
  .s-thin {
    stroke: var(--scene-ink);
    stroke-width: 1.5;
  }
  .s-cloud {
    stroke: var(--scene-cloud);
    stroke-width: 2;
  }
  .s-sun {
    stroke: var(--scene-sun);
    stroke-width: 3;
  }
  .s-red {
    stroke: var(--scene-red);
    stroke-width: 4;
  }
  .s-primary {
    stroke: var(--scene-primary);
    stroke-width: 4;
  }
  .s-muted {
    stroke: var(--scene-muted);
    stroke-width: 2;
  }
  .s-dog {
    stroke: var(--scene-dog);
    stroke-width: 5;
  }
  .s-success {
    stroke: var(--scene-success);
    stroke-width: 2.5;
  }
  .s-pink {
    stroke: var(--scene-pink);
    stroke-width: 4;
  }
  .s-dash {
    stroke: var(--scene-ink);
    stroke-width: 2;
    stroke-dasharray: 3 5;
  }
  .s-windows {
    stroke: var(--scene-sun);
    stroke-width: 4;
    stroke-linecap: butt;
    stroke-dasharray: 4 6;
  }
  .s-road {
    stroke: var(--scene-sun);
    stroke-width: 2;
    stroke-linecap: butt;
    stroke-dasharray: 10 8;
  }
  /* The dash period (10 + 14) is the distance a-pour travels, so the loop has no seam. */
  .s-pour {
    stroke: var(--scene-cloud);
    stroke-width: 3;
    stroke-linecap: butt;
    stroke-dasharray: 10 14;
  }
  .s-spikes {
    stroke: var(--scene-trunk);
    stroke-width: 4;
    stroke-linecap: butt;
    stroke-dasharray: 3 5;
  }

  .o-b {
    transform-origin: bottom center;
  }
  .o-t {
    transform-origin: top center;
  }
  .o-l {
    transform-origin: left center;
  }
  .o-r {
    transform-origin: right center;
  }
  .o-bl {
    transform-origin: bottom left;
  }

  .a-bob {
    animation: scene-bob 3s ease-in-out infinite;
  }
  .a-bob-fast {
    animation: scene-bob 1.4s ease-in-out infinite;
  }
  .a-float {
    animation: scene-float 5s ease-in-out infinite;
  }
  .a-sway {
    animation: scene-sway 3s ease-in-out infinite alternate;
  }
  .a-wag {
    animation: scene-wag 1.2s ease-in-out infinite;
  }
  .a-blink {
    animation: scene-blink 2s ease-in-out infinite;
  }
  .a-blinkeye {
    animation: scene-blinkeye 4s linear infinite;
  }
  .a-twinkle {
    animation: scene-twinkle 2.4s ease-in-out infinite alternate;
  }
  .a-spin {
    animation: scene-spin 6s linear infinite;
  }
  .a-chase {
    animation: scene-spin 3s linear infinite;
  }
  .a-steam {
    animation: scene-steam 3s var(--ease-out) infinite;
  }
  .a-bounce {
    animation: scene-bounce 1.6s ease-in-out infinite;
  }
  .a-stomp {
    animation: scene-stomp 2s ease-in-out infinite;
  }
  .a-pulse {
    animation: scene-pulse 2s ease-in-out infinite alternate;
  }
  .a-drift {
    animation: scene-drift 5s ease-in-out infinite alternate;
  }
  .a-patrol {
    animation: scene-patrol 6s ease-in-out infinite alternate;
  }
  .a-cross {
    animation: scene-cross 6s linear infinite;
  }
  .a-shake {
    animation: scene-shake 2s ease-in-out infinite;
  }
  .a-wave {
    animation: scene-wave 1.2s ease-in-out infinite alternate;
  }
  .a-flap {
    animation: scene-flap 1.2s ease-in-out infinite alternate;
  }
  .a-cape {
    animation: scene-cape 1.2s ease-in-out infinite alternate;
  }
  .a-flip {
    animation: scene-flip 2s linear infinite;
  }
  .a-fall {
    animation: scene-fall 4s linear infinite;
  }
  .a-pour {
    animation: scene-pour 1.2s linear infinite;
  }
  .a-pop {
    animation: scene-pop 2.4s var(--ease-out) infinite;
  }
  .a-arc {
    animation: scene-arc 2.4s ease-in-out infinite;
  }
  .a-rise {
    animation: scene-rise 6s ease-in-out infinite alternate;
  }
  .a-grow {
    animation: scene-grow 3s ease-in-out infinite;
  }
  .a-tilt {
    animation: scene-tilt 3s ease-in-out infinite alternate;
  }
  .a-lid {
    animation: scene-lid 2.4s ease-in-out infinite alternate;
  }
  .a-flicker {
    animation: scene-flicker 1.2s ease-in-out infinite alternate;
  }
  .a-shoot {
    animation: scene-shoot 1.2s linear infinite;
  }

  /* Phase offsets, after the loops so they win over the shorthand's reset of the delay.
     Negative, so a staggered part is already mid-loop rather than waiting to start. */
  .d1 {
    animation-delay: -0.4s;
  }
  .d2 {
    animation-delay: -0.8s;
  }
  .d3 {
    animation-delay: -1.2s;
  }
  .d4 {
    animation-delay: -1.6s;
  }
  .d5 {
    animation-delay: -2s;
  }

  @keyframes scene-bob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-4px);
    }
  }
  @keyframes scene-float {
    0%,
    100% {
      transform: translate(0, 0);
    }
    33% {
      transform: translate(3px, -5px);
    }
    66% {
      transform: translate(-3px, -2px);
    }
  }
  @keyframes scene-sway {
    from {
      transform: rotate(-5deg);
    }
    to {
      transform: rotate(5deg);
    }
  }
  @keyframes scene-wag {
    0%,
    50%,
    100% {
      transform: rotate(-18deg);
    }
    25%,
    75% {
      transform: rotate(18deg);
    }
  }
  @keyframes scene-blink {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.25;
    }
  }
  @keyframes scene-blinkeye {
    0%,
    90%,
    100% {
      transform: scaleY(1);
    }
    95% {
      transform: scaleY(0.1);
    }
  }
  @keyframes scene-twinkle {
    from {
      opacity: 0.3;
      transform: scale(0.6);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  @keyframes scene-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes scene-steam {
    0% {
      opacity: 0;
      transform: translateY(0);
    }
    25% {
      opacity: 0.9;
    }
    100% {
      opacity: 0;
      transform: translateY(-18px);
    }
  }
  @keyframes scene-bounce {
    0%,
    100% {
      transform: translateY(0);
    }
    45% {
      transform: translateY(-14px);
    }
  }
  @keyframes scene-stomp {
    0%,
    50%,
    100% {
      transform: translateY(0) rotate(0);
    }
    25% {
      transform: translateY(-3px) rotate(-2deg);
    }
    75% {
      transform: translateY(-3px) rotate(2deg);
    }
  }
  @keyframes scene-pulse {
    from {
      transform: scale(1);
    }
    to {
      transform: scale(1.08);
    }
  }
  @keyframes scene-drift {
    from {
      transform: translateX(-12px);
    }
    to {
      transform: translateX(12px);
    }
  }
  @keyframes scene-patrol {
    from {
      transform: translateX(-50px);
    }
    to {
      transform: translateX(50px);
    }
  }
  @keyframes scene-cross {
    from {
      transform: translateX(-80px);
    }
    to {
      transform: translateX(300px);
    }
  }
  @keyframes scene-shake {
    0%,
    30%,
    100% {
      transform: rotate(0);
    }
    5%,
    15% {
      transform: rotate(-10deg);
    }
    10%,
    20% {
      transform: rotate(10deg);
    }
  }
  @keyframes scene-wave {
    from {
      transform: rotate(-25deg);
    }
    to {
      transform: rotate(15deg);
    }
  }
  @keyframes scene-flap {
    from {
      transform: scaleY(1);
    }
    to {
      transform: scaleY(0.4);
    }
  }
  @keyframes scene-cape {
    from {
      transform: scale(1, 1);
    }
    to {
      transform: scale(0.92, 0.8);
    }
  }
  @keyframes scene-flip {
    0%,
    100% {
      transform: scaleX(1);
    }
    50% {
      transform: scaleX(-1);
    }
  }
  @keyframes scene-fall {
    0% {
      opacity: 0;
      transform: translateY(-20px) rotate(0);
    }
    10%,
    90% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(130px) rotate(270deg);
    }
  }
  @keyframes scene-pour {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(24px);
    }
  }
  @keyframes scene-pop {
    0% {
      opacity: 0;
      transform: translateY(0) scale(0.6);
    }
    20%,
    70% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
    100% {
      opacity: 0;
      transform: translateY(-6px) scale(1);
    }
  }
  @keyframes scene-arc {
    0% {
      opacity: 0;
      transform: translate(0, 0);
    }
    10%,
    90% {
      opacity: 1;
    }
    50% {
      transform: translate(50px, -30px);
    }
    100% {
      opacity: 0;
      transform: translate(100px, 30px);
    }
  }
  @keyframes scene-rise {
    from {
      transform: translateY(6px);
    }
    to {
      transform: translateY(-6px);
    }
  }
  @keyframes scene-grow {
    0% {
      transform: scaleX(0.05);
    }
    80%,
    100% {
      transform: scaleX(1);
    }
  }
  @keyframes scene-tilt {
    from {
      transform: rotate(0);
    }
    to {
      transform: rotate(-14deg);
    }
  }
  @keyframes scene-lid {
    from {
      transform: rotate(0);
    }
    to {
      transform: rotate(-22deg);
    }
  }
  @keyframes scene-flicker {
    from {
      opacity: 0.8;
      transform: scaleY(0.85);
    }
    to {
      opacity: 1;
      transform: scaleY(1.1);
    }
  }
  @keyframes scene-shoot {
    0% {
      opacity: 0;
      transform: translateY(10px);
    }
    20% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-14px);
    }
  }
`;
