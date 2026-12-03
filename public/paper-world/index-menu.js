// A discreet "+" in the bottom-left corner. Hover says "index"; click opens a list of
// everything linked from the site, grouped (projects, sites, socials), each group expandable.
// Five concepts share the same markup and differ only in styling/animation: mountIndex(1..5).
import { CARD } from './common.js';

export const INDEX = [
  { label: 'Projects', desc: 'some things I made before AI existed', items: [
    { name: 'Habitat Sartorial', note: 'a shop for a clothing nonprofit', url: 'https://www.habitatsartorial.org' },
    { name: "Chandler's favorite album", note: 'chandler bing holds your album', url: 'https://www.chandlersfavoritealbum.com' },
    { name: 'Teagan lamp', note: "turn off my friend's desk lamp", url: 'https://teaganlamp.com' },
    { name: 'SpaceTiger', note: 'yelp for unofficial campus spaces', url: 'https://github.com/tybens/SpaceTiger' },
    { name: 'Lonely raids', note: 'raid lonely twitch streamers', url: 'https://github.com/tybens/lonelyraids-react' },
    { name: 'Predicting homelessness', note: 'data science on what drives it', url: 'https://github.com/tybens/predicting-homelessness' },
    { name: "Chandler's instagram bot", note: 'posts the album photos daily', url: 'https://github.com/tybens/chandlers-instagram-bot' },
  ] },
  { label: 'Sandbox', desc: 'fun new projects hosted on this site', items: [
    { name: 'Training calendar', note: 'my training plan', url: '/sandbox/calendar/' },
  ] },
  { label: 'Paper world', desc: 'a little controller for this world', pad: true, items: [
    { name: 'A', note: 'jump', act: 'jump' },
    { name: 'B', note: 'boost', act: 'boost' },
    { name: 'Select', note: 'switch cart', act: 'ride' },
    { name: 'Start', note: 'the story', act: 'chronicle' },
  ] },
  { label: 'Socials', items: CARD.links.map((l) => ({ name: l.label[0].toUpperCase() + l.label.slice(1), note: l.text, url: l.url })) },
];

const ROMAN = ['i', 'ii', 'iii', 'iv', 'v'];

const CSS = `
.ix{position:fixed;left:16px;bottom:16px;z-index:7;font:400 12px Inter,system-ui,sans-serif;color:#6f6b63;-webkit-tap-highlight-color:transparent}
.ix *{box-sizing:border-box}
.ix button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.ix a{color:#262522;text-decoration:none}
.ix button.ix-a{width:100%}
.ix-plus{position:relative;z-index:3;width:34px;height:34px;border-radius:50%!important;display:grid;place-items:center;color:#3f3d38;background:rgba(251,250,246,.9)!important;border:1px solid rgba(60,58,52,.16)!important;box-shadow:0 6px 14px -10px rgba(40,35,25,.55);opacity:.72;transition:opacity .3s,transform .5s cubic-bezier(.2,.8,.2,1),box-shadow .3s}
.ix-plus svg{width:12px;height:12px;overflow:visible}
.ix-plus:hover,.ix-plus:focus-visible,.ix.open .ix-plus{opacity:1;box-shadow:0 8px 18px -10px rgba(40,35,25,.6)}
.ix.open .ix-plus{transform:rotate(45deg)}
.ix-plus:focus-visible{outline:1px solid rgba(60,58,52,.3);outline-offset:2px;border-radius:50%}
.ix-tip{position:absolute;z-index:3;left:42px;bottom:11px;font-size:10px;letter-spacing:.28em;white-space:nowrap;pointer-events:none;opacity:0;transform:translateX(-5px);transition:opacity .3s,transform .3s}
.ix-plus:hover+.ix-tip,.ix-plus:focus-visible+.ix-tip{opacity:.7;transform:none}
.ix.open .ix-tip{opacity:0!important}
.ix-panel{pointer-events:none}
.ix.open .ix-panel{pointer-events:auto}
.ix-l{display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.8,.2,1)}
.ix-l>div{overflow:hidden;min-height:0}
.ix-g.on .ix-l{grid-template-rows:1fr}
.ix .ix-a{display:flex;align-items:baseline;gap:8px;padding:5px 0}
.ix-a b{font-weight:400;color:#262522;white-space:nowrap}
.ix-a i{flex:1;min-width:0;font-style:normal;color:#8d887e;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ix-a:hover b{text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(38,37,34,.35)}
.ix-a em{font-style:normal;color:#a39e94;font-size:10px;margin-left:auto}
.ix-n{color:#a39e94;font-size:10px;letter-spacing:.1em}
.ix-d{display:block;font:italic 400 15px 'Cormorant Garamond',Georgia,serif;color:#8d887e;padding:2px 0 4px}
.v4 .ix-d{padding-left:0;font-size:15px}
.v5 .ix-d{position:absolute;top:7px;left:16px;padding:0;font-size:14px}
.v5 .ix-g:not(.on) .ix-d{visibility:hidden}
.ix-paper{background:#fbfaf6;border:1px solid rgba(60,58,52,.12);box-shadow:0 10px 24px -18px rgba(40,35,25,.55)}

/* 1 · fold: a strip of paper that unfolds upward, one panel at a time */
.v1 .ix-panel{position:absolute;left:0;bottom:44px;width:min(330px,calc(100vw - 32px));perspective:800px;display:flex;flex-direction:column}
.v1 .ix-g{transform-origin:50% 100%;transform:rotateX(-92deg);opacity:0;transition:transform .55s cubic-bezier(.2,.8,.2,1),opacity .35s;transition-delay:calc(var(--r)*90ms)}
.v1 .ix-g+.ix-g{border-top:0}
.v1.open .ix-g{transform:none;opacity:1}
.v1 .ix-h{display:flex;width:100%;align-items:baseline;justify-content:space-between;padding:11px 14px;letter-spacing:.22em;font-size:10.5px;text-transform:uppercase}
.v1 .ix-h .ix-n{margin:0 auto 0 10px}
.v1 .ix-h::after{display:inline-block;content:'+';font-size:13px;letter-spacing:0;color:#a39e94;transition:transform .35s}
.v1 .ix-g.on .ix-h::after{transform:rotate(45deg)}
.v1 .ix-l>div{padding:0 14px}
.v1 .ix-g.on .ix-l>div{padding-bottom:8px}

/* 2 · drawer: a thin paper drawer slides up from the bottom edge, three columns */
.v2 .ix-panel{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:center;gap:40px;padding:22px 64px 30px;background:rgba(251,250,246,.96);border-top:1px solid rgba(60,58,52,.1);box-shadow:0 -14px 30px -24px rgba(40,35,25,.45);transform:translateY(102%);transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.v2.open .ix-panel{transform:none}
.v2 .ix-g{width:250px;opacity:0;transform:translateY(10px);transition:opacity .4s,transform .5s;transition-delay:calc(.15s + var(--i)*70ms)}
.v2.open .ix-g{opacity:1;transform:none}
.v2 .ix-h{display:flex;width:100%;align-items:baseline;gap:10px;padding:4px 0 8px;border-bottom:1px solid rgba(60,58,52,.12);font:500 21px 'Cormorant Garamond',Georgia,serif;color:#262522}
.v2 .ix-h .ix-n{margin-left:auto}
.v2 .ix-h::after{display:inline-block;content:'↓';font:400 11px Inter,sans-serif;color:#a39e94;transition:transform .35s}
.v2 .ix-g.on .ix-h::after{transform:rotate(180deg)}
.v2 .ix-l>div{padding-top:4px}
@media (max-width:700px){.v2 .ix-panel{flex-direction:column;gap:14px;padding:18px 22px 56px}.v2 .ix-g{width:auto}}

/* 3 · fan: three paper discs fan out in an arc; a disc opens its list above */
.v3 .ix-panel{position:absolute;left:0;bottom:0;width:0;height:0}
.v3 .ix-g{position:absolute;left:0;bottom:0}
.v3 .ix-h{position:absolute;left:-10px;bottom:-10px;width:54px;height:54px;border-radius:50%;display:grid;place-items:center;text-align:center;font-size:8.5px;letter-spacing:.12em;text-transform:uppercase;transform:translate(0,0) scale(.3);opacity:0;transition:transform .55s cubic-bezier(.3,1.4,.5,1),opacity .3s,background .3s;transition-delay:calc(var(--i)*60ms)}
.v3 .ix-h .ix-n{display:none}
/* arc of radius 105 around the centre of the + */
.v3.open .ix-g:nth-child(1) .ix-h{transform:translate(5px,-106px);opacity:1}
.v3.open .ix-g:nth-child(2) .ix-h{transform:translate(57px,-92px);opacity:1}
.v3.open .ix-g:nth-child(3) .ix-h{transform:translate(96px,-53px);opacity:1}
.v3.open .ix-g:nth-child(4) .ix-h{transform:translate(110px,-1px);opacity:1}
.v3 .ix-d{opacity:0;transition:opacity .3s}
.v3 .ix-g.on .ix-d{opacity:1}
.v3 .ix-g.on .ix-h{background:#f1eee6;color:#262522}
.v3 .ix-l{position:absolute;left:0;bottom:190px;width:min(330px,calc(100vw - 32px));display:block}
.v3 .ix-l>div{overflow:visible}
.v3 .ix-a{opacity:0;transform:translateX(-10px);pointer-events:none;transition:opacity .3s,transform .4s;transition-delay:0s;white-space:nowrap}
.v3 .ix-g.on .ix-a{opacity:1;transform:none;pointer-events:auto;transition-delay:calc(var(--j)*55ms)}
.v3 .ix-l>div::before{content:attr(data-label);display:block;font:italic 400 22px 'Cormorant Garamond',Georgia,serif;color:#262522;margin-bottom:4px;opacity:0;transition:opacity .3s}
.v3 .ix-g.on .ix-l>div::before{opacity:1}
.v3 .ix-l>div{padding:12px 16px;border-radius:2px;background:rgba(251,250,246,0);transition:background .3s,box-shadow .3s}
.v3 .ix-g.on .ix-l>div{background:rgba(251,250,246,.94);box-shadow:0 10px 24px -18px rgba(40,35,25,.55)}

/* 4 · contents: no box, just a book's table of contents set over the world */
.v4 .ix-panel{position:absolute;left:-16px;bottom:-16px;width:min(380px,100vw);padding:30px 34px 64px 30px;background:radial-gradient(120% 100% at 0 100%,rgba(251,250,246,.97) 55%,rgba(251,250,246,0) 100%);opacity:0;transition:opacity .4s}
.v4.open .ix-panel{opacity:1}
.v4 .ix-title{font:500 30px 'Cormorant Garamond',Georgia,serif;letter-spacing:.2em;color:#262522;margin:0 0 10px;clip-path:inset(0 100% 0 0);transition:clip-path .6s cubic-bezier(.2,.8,.2,1)}
.v4.open .ix-title{clip-path:inset(0 0 0 0)}
.v4 .ix-g{clip-path:inset(0 100% 0 0);transition:clip-path .6s cubic-bezier(.2,.8,.2,1);transition-delay:calc(.12s + var(--i)*110ms)}
.v4.open .ix-g{clip-path:inset(0 0 0 0)}
.v4 .ix-h{display:flex;width:100%;align-items:baseline;gap:10px;padding:6px 0;font:400 22px 'Cormorant Garamond',Georgia,serif;color:#262522}
.v4 .ix-h::before{content:attr(data-r) '.';font:italic 400 17px 'Cormorant Garamond',Georgia,serif;color:#8d887e;width:22px}
.v4 .ix-h .ix-dots,.v4 .ix-a .ix-dots{flex:1;border-bottom:1px dotted rgba(60,58,52,.35);transform:translateY(-5px)}
.v4 .ix-l>div{padding-left:32px}
.v4 .ix-a{font:italic 400 17px 'Cormorant Garamond',Georgia,serif;padding:3px 0}
.v4 .ix-a i{display:none}
.v4 .ix-a em{margin-left:0}

/* 5 · index cards: a little card file fans up; tabs pick which card is in front */
.v5 .ix-panel{position:absolute;left:0;bottom:40px;width:min(420px,calc((100vw - 32px) / 1.15));height:272px;zoom:1.15} /* the whole card file, text and all, at 1.15× */
.v5 .ix-g{position:absolute;left:0;right:0;bottom:0;height:244px;padding:30px 16px 10px;border-radius:2px;background:#fbfaf6 repeating-linear-gradient(#0000 0 25px,rgba(120,150,190,.2) 25px 26px) 0 36px/100% calc(100% - 36px) no-repeat;border:1px solid rgba(60,58,52,.13);box-shadow:0 8px 20px -16px rgba(40,35,25,.6);transform-origin:0 100%;transform:translateY(30px) rotate(-14deg) scale(.4);opacity:0;transition:transform .55s cubic-bezier(.2,.9,.3,1.15),opacity .3s;transition-delay:calc(var(--r)*70ms);z-index:var(--z)}
.v5 .ix-g::before{content:'';position:absolute;left:0;right:0;top:30px;height:1px;background:rgba(200,120,110,.35)}
.v5.open .ix-g{opacity:1;transform:translate(calc(var(--i)*2px),0) rotate(calc((var(--i) - 1.5)*-.5deg))}
.v5 .ix-g.on{z-index:9}
.v5 .ix-h{position:absolute;top:-22px;left:var(--tab);height:23px;padding:0 12px;display:flex;align-items:center;gap:6px;background:#fbfaf6;border:1px solid rgba(60,58,52,.13);border-bottom:0;border-radius:3px 3px 0 0;font-size:9px;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap}
.v5 .ix-g:nth-child(1){--tab:10px}.v5 .ix-g:nth-child(2){--tab:112px}.v5 .ix-g:nth-child(3){--tab:200px}.v5 .ix-g:nth-child(4){--tab:318px}
@media (max-width:520px){.v5 .ix-h{padding:0 7px;font-size:8px;letter-spacing:.08em}.v5 .ix-h .ix-n{display:none}.v5 .ix-g:nth-child(1){--tab:4px}.v5 .ix-g:nth-child(2){--tab:68px}.v5 .ix-g:nth-child(3){--tab:128px}.v5 .ix-g:nth-child(4){--tab:212px}}
.v5 .ix-g.on .ix-h{color:#262522}
.v5 .ix-l,.v5 .ix-g.on .ix-l{display:block}
.v5 .ix-l>div{overflow:visible}
.v5 .ix-a{height:26px;padding:0;align-items:flex-end;padding-bottom:3px;font:400 17px 'Cormorant Garamond',Georgia,serif}
.v5 .ix-a i{font:italic 400 14px 'Cormorant Garamond',Georgia,serif}
/* the paper world's game pad: d-pad = card / flip / taunt / emote (unlabelled), A hops, B boosts, select switches carts, start opens the story */
.ix-pad{position:relative;height:184px;margin-top:8px;border-radius:12px 12px 38px 12px;background:linear-gradient(#f1eee7,#e6e2d8);border:1px solid rgba(60,58,52,.17);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 -3px 0 rgba(60,58,52,.05),0 8px 16px -12px rgba(40,35,25,.55);font-family:Inter,system-ui,sans-serif;touch-action:none;-webkit-user-select:none;user-select:none}
.ix-pad button{position:absolute;touch-action:none}
.ix-pad .pad-brand{position:absolute;left:0;right:0;top:12px;text-align:center;font:italic 500 15px 'Cormorant Garamond',Georgia,serif;letter-spacing:.06em;color:#8d887e}
.ix-pad .pad-brand b{font:500 8px Inter,sans-serif;letter-spacing:.3em;vertical-align:2px;margin-left:5px;color:#a39e94}
.ix-pad .pad-ab{position:absolute;right:16px;top:50px;width:112px;height:96px;transform:rotate(-24deg);transform-origin:50% 50%}
.ix-pad .pad-ab::before{content:'';position:absolute;left:4px;right:4px;top:30px;height:50px;border-radius:26px;background:rgba(60,58,52,.07)}
.ix-pad .pad-btn{width:42px;height:42px;border-radius:50%!important;background:radial-gradient(circle at 40% 35%,#c97c68,#ad5f4c)!important;box-shadow:0 3px 0 #8c4a3b,0 5px 8px -4px rgba(40,35,25,.6);color:rgba(255,255,255,.88)!important;font:600 13px Inter,sans-serif!important;text-align:center!important;transition:transform .06s,box-shadow .06s}
.ix-pad .pad-btn[data-pad=boost]{left:8px;top:34px}
.ix-pad .pad-btn[data-pad=jump]{right:8px;top:34px}
.ix-pad .pad-lab{position:absolute;top:82px;width:58px;text-align:center;font:italic 400 14px 'Cormorant Garamond',Georgia,serif;color:#6f6b63;pointer-events:none}
.ix-pad .pad-lab.b{left:0}.ix-pad .pad-lab.a{right:0}
.ix-pad .pad-ss{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);display:flex;align-items:center;gap:12px}
.ix-pad .pad-grille{position:absolute;right:20px;bottom:14px;display:flex;gap:5px;transform:rotate(-24deg)}
.ix-pad .pad-grille i{width:3px;height:22px;border-radius:2px;background:rgba(60,58,52,.13)}
.ix-pad button.on{transform:translateY(2px);box-shadow:0 0 0 #2f2d29}
.ix-pad .pad-btn.on{transform:translateY(2px);box-shadow:0 1px 0 #8c4a3b,0 2px 4px -3px rgba(40,35,25,.6)}
.ix-pad button:focus-visible{outline:1px solid rgba(60,58,52,.45);outline-offset:3px}
.v5 .ix-g.pad{padding-top:30px}
.v5 .ix-g.pad .ix-pad{margin-top:14px;height:178px}
/* select + start: charcoal keys like the d-pad, each set into a soft recessed well pressed into the body */
.ix-pad .pad-ss>div{position:relative;display:grid;place-items:center;height:22px}
.ix-pad .pad-ss>div::before{content:'';position:absolute;inset:0;border-radius:11px;background:linear-gradient(rgba(60,58,52,.1),rgba(60,58,52,.04));box-shadow:inset 0 1.5px 2px rgba(40,35,25,.28),0 1px 0 rgba(255,255,255,.85)}
.ix-pad .ss-ride{width:46px}.ix-pad .ss-chronicle{width:26px}
.ix-pad .pad-pill{position:relative!important;transition:transform .07s,box-shadow .07s,filter .07s}
.ix-pad .pad-pill[data-pad=ride]{width:30px;height:8px;margin-top:-2px;border-radius:4px!important;background:linear-gradient(#57544d,#3d3a35)!important;box-shadow:0 2px 0 #2a2824,inset 0 1px 0 rgba(255,255,255,.16)}
.ix-pad .pad-pill[data-pad=ride].on{transform:translateY(2px);box-shadow:0 0 0 #2a2824,inset 0 1px 0 rgba(255,255,255,.1)}
.ix-pad .pad-pill[data-pad=chronicle]{width:11px;height:13px;margin:-2px 0 0 3px;background:linear-gradient(#57544d,#3d3a35)!important;clip-path:polygon(0 0,100% 50%,0 100%);filter:drop-shadow(0 2px 0 #2a2824)}
.ix-pad .pad-pill[data-pad=chronicle].on{transform:translateY(2px);filter:none}

/* the thumbstick: a charcoal cap in a recessed well, same family as select/start */
.ix-pad .pad-joy{position:absolute;left:22px;top:52px;width:86px;height:86px;border-radius:50%;background:radial-gradient(circle at 50% 40%,rgba(60,58,52,.05),rgba(60,58,52,.13));box-shadow:inset 0 2px 4px rgba(40,35,25,.3),0 1px 0 rgba(255,255,255,.9);touch-action:none;cursor:grab}
.ix-pad .pad-joy::before{content:'';position:absolute;inset:14px;border-radius:50%;border:1px dashed rgba(60,58,52,.12)}
.ix-pad .pad-knob{position:absolute;left:21px;top:21px;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 45% 35%,#5d5a53,#3a3833 70%);box-shadow:0 3px 0 #2a2824,0 6px 10px -4px rgba(40,35,25,.6),inset 0 1px 0 rgba(255,255,255,.18);transition:transform .14s cubic-bezier(.3,1.5,.5,1);pointer-events:none}
.ix-pad .pad-knob::after{content:'';position:absolute;inset:9px;border-radius:50%;background:repeating-radial-gradient(circle,rgba(255,255,255,.06) 0 1px,transparent 1px 4px)}
.ix-pad .pad-joy.on{cursor:grabbing}.ix-pad .pad-joy.on .pad-knob{transition:none}

/* the rest of the shell in the same language: bevelled body, embossed title, keys sitting in recessed wells */
.ix-pad{background:linear-gradient(170deg,#f3f0e9,#e5e1d7)!important;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.95),inset 0 -2px 3px rgba(60,58,52,.08),0 1px 0 rgba(60,58,52,.08),0 10px 18px -12px rgba(40,35,25,.6)!important}
.ix-pad .pad-brand{color:#a39e94;text-shadow:0 1px 0 rgba(255,255,255,.9),0 -1px 0 rgba(60,58,52,.12)}
.ix-pad .pad-brand b{color:#b3aea4;text-shadow:0 1px 0 rgba(255,255,255,.9)}
.ix-pad .pad-ab::before{top:28px;height:54px;border-radius:28px;background:linear-gradient(rgba(60,58,52,.1),rgba(60,58,52,.04));box-shadow:inset 0 2px 3px rgba(40,35,25,.26),0 1px 0 rgba(255,255,255,.85)}
.ix-pad .pad-btn{background:radial-gradient(circle at 42% 32%,#d58a75,#b4644f 62%,#9f5442)!important;box-shadow:0 3px 0 #82432f,0 5px 7px -3px rgba(40,35,25,.55),inset 0 1px 0 rgba(255,255,255,.28)!important;color:rgba(255,248,240,.92)!important;text-shadow:0 -1px 0 rgba(90,40,30,.45)}
.ix-pad .pad-btn.on{transform:translateY(2px);box-shadow:0 1px 0 #82432f,0 2px 3px -2px rgba(40,35,25,.55),inset 0 1px 2px rgba(60,20,10,.25)!important}
.ix-pad .pad-grille i{width:4px;height:24px;border-radius:3px;background:rgba(60,58,52,.12);box-shadow:inset 0 1.5px 2px rgba(40,35,25,.3),0 1px 0 rgba(255,255,255,.85)}

/* phones: on the Paper world tab the card file shrinks to a low bar that is just the pad, full width */
@media (max-width:520px){
  .ix-pad .pad-joy{left:16px;top:23px}
  .ix-pad .pad-ab{right:0;top:18px}
  .v5 .ix-panel{transition:height .35s cubic-bezier(.2,.8,.2,1)}
  .v5 .ix-g{transition:transform .55s cubic-bezier(.2,.9,.3,1.15),opacity .3s,height .35s cubic-bezier(.2,.8,.2,1)}
  .v5 .ix-panel:has(.ix-g.pad.on){width:calc((100vw - 32px) / 1.15);height:178px}
  .v5 .ix-panel:has(.ix-g.pad.on) .ix-g{height:150px}
  .v5 .ix-panel:has(.ix-g.pad.on) .ix-g:not(.on) .ix-l{visibility:hidden}
  .v5 .ix-g.pad{background:#fbfaf6;padding:8px}
  .v5 .ix-g.pad::before,.v5 .ix-g.pad .ix-d{display:none}
  .v5 .ix-g.pad .ix-pad{margin:0;height:132px;border-radius:12px 12px 30px 12px}
  .ix-pad .pad-brand{display:none}
  .ix-pad .pad-ss{left:50%;top:12px;bottom:auto;gap:7px}
      .ix-pad .pad-grille{display:none}
}
`;

// a little handheld: d-pad on the left, B and A on the right, select and start below
const pad = (items) => {
  const it = Object.fromEntries(items.map((x) => [x.act, x]));
  const ss = (k, lab) => it[k] ? `<div class="ss-${k}"><button class="pad-pill" data-pad="${k}" aria-label="${lab}: ${it[k].note}"></button></div>` : '';
  return `<div class="ix-pad">
    <div class="pad-brand">paper world<b>pocket</b></div>
    <div class="pad-joy" role="application" aria-label="steer"><div class="pad-knob"></div></div>
    <div class="pad-ab">
      ${it.boost ? '<button class="pad-btn" data-pad="boost" aria-label="B: boost">B</button>' : ''}
      ${it.jump ? '<button class="pad-btn" data-pad="jump" aria-label="A: jump">A</button>' : ''}
    </div>
    <div class="pad-ss">${ss('ride', 'select')}${ss('chronicle', 'start')}</div>
    <div class="pad-grille"><i></i><i></i><i></i><i></i><i></i></div>
  </div>`;
};

export function mountIndex(variant = 1, { data = INDEX, actions = {} } = {}) {
  // the world tools only where there is a world, and only the ones this page can do
  data = data.map((g) => ({ ...g, items: g.items.filter((it) => !it.act || actions[it.act]) })).filter((g) => g.items.length);
  variant = Math.max(1, Math.min(5, variant | 0));
  if (!document.getElementById('ix-css')) { const st = document.createElement('style'); st.id = 'ix-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div'); root.className = `ix v${variant}`;
  const ext = (u) => /^https?:/.test(u);
  const groups = data.map((g, i) => `
    <div class="ix-g${variant === 5 && i === 0 ? ' on' : ''}${g.pad ? ' pad' : ''}" style="--i:${i};--r:${data.length - 1 - i};--z:${i + 1}">
      <button class="ix-h${variant === 3 ? ' ix-paper' : ''}" data-r="${ROMAN[i]}" aria-expanded="${variant === 5 && i === 0}">${g.label}${variant === 4 ? '<span class="ix-dots"></span>' : ''}${g.pad ? '' : `<span class="ix-n">${g.items.length}</span>`}</button>
      <div class="ix-l"><div data-label="${g.label}">${g.desc ? `<span class="ix-d">${g.desc}</span>` : ''}${g.pad ? pad(g.items) : g.items.map((it, j) => `
        ${it.act ? `<button class="ix-a" style="--j:${j}" data-act="${it.act}"><b>${it.name}</b>${variant === 4 ? '<span class="ix-dots"></span>' : ''}<i>${it.note}</i><em>·</em></button>` : `<a class="ix-a" style="--j:${j}" href="${it.url}"${ext(it.url) ? ' target="_blank" rel="noopener"' : ''}><b>${it.name}</b>${variant === 4 ? '<span class="ix-dots"></span>' : ''}<i>${it.note}</i><em>${ext(it.url) || it.url.startsWith('mailto') ? '↗' : '→'}</em></a>`}`).join('')}
      </div></div>
    </div>`).join('');
  root.innerHTML = `
    <button class="ix-plus" aria-label="index" aria-expanded="false"><svg viewBox="0 0 12 12"><path d="M6 0V12M0 6H12" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button>
    <span class="ix-tip">index</span>
    <nav class="ix-panel" aria-label="index">${variant === 4 ? '<div class="ix-title">INDEX</div>' : ''}${groups}</nav>`;
  if (variant === 1) root.querySelectorAll('.ix-g').forEach((g) => g.classList.add('ix-paper'));
  document.body.appendChild(root);

  const plus = root.querySelector('.ix-plus');
  const setOpen = (on) => {
    if (!on) pinned = false; else if (variant === 4) pinned = true;
    root.classList.toggle('open', on); plus.setAttribute('aria-expanded', on);
    if (!on && variant !== 5) root.querySelectorAll('.ix-g.on').forEach((g) => { g.classList.remove('on'); g.querySelector('.ix-h').setAttribute('aria-expanded', 'false'); });
  };
  // concepts 3 and 4 open on hover (mouse only); clicking the + then pins it open, clicking again closes it
  const hoverOpen = (variant === 3 || variant === 4) && matchMedia('(hover: hover) and (pointer: fine)').matches;
  let pinned = false, leaveT = 0;
  if (hoverOpen) {
    root.addEventListener('mouseenter', () => { clearTimeout(leaveT); if (!root.classList.contains('open')) setOpen(true); });
    // the fan folds back when you move away; the contents (4) stays until you click the + or click off it
    if (variant === 3) root.addEventListener('mouseleave', () => { clearTimeout(leaveT); if (!pinned) leaveT = setTimeout(() => setOpen(false), 450); });
    else pinned = true;
  }
  // concept 4 also opens each section as you hover it; it stays open until its heading is clicked or the menu closes
  if (hoverOpen && variant === 4) root.querySelectorAll('.ix-g').forEach((g) => {
    const h = g.querySelector('.ix-h');
    g.addEventListener('mouseenter', () => { g.classList.add('on'); h.setAttribute('aria-expanded', 'true'); });
  });
  plus.addEventListener('click', () => {
    const open = root.classList.contains('open');
    if (hoverOpen && open && !pinned) { pinned = true; return; }
    pinned = false; setOpen(!open);
  });
  root.querySelectorAll('.ix-h').forEach((h) => h.addEventListener('click', () => {
    const g = h.parentElement, on = !g.classList.contains('on');
    // fan and card file show one group at a time; the lists can have several open
    if (variant === 3 || variant === 5) root.querySelectorAll('.ix-g.on').forEach((o) => { o.classList.remove('on'); o.querySelector('.ix-h').setAttribute('aria-expanded', 'false'); });
    if (on || variant === 5) { g.classList.add('on'); h.setAttribute('aria-expanded', 'true'); } else { g.classList.remove('on'); h.setAttribute('aria-expanded', 'false'); }
  }));
  // the pad: the thumbstick steers. Easter egg: hold select and push the stick
  // up = view the card, down = flip it, left = taunt, right = emote (a tap of select on its own still switches carts)
  const COMBO = { u: 'card', d: 'flip', l: 'taunt', r: 'emote' };
  let selHeld = false, comboUsed = false, comboDir = null;
  root.querySelectorAll('.pad-joy').forEach((jy) => {
    const knob = jy.querySelector('.pad-knob'); let id = null;
    const move = (e) => {
      const r = jy.getBoundingClientRect(), z = r.width / (jy.offsetWidth || r.width), R = r.width / 2 - 10 * z; // z: the panel's zoom
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R);
      const x = (dx / d) * k, y = (-dy / d) * k;
      knob.style.transform = `translate(${(x * R) / z}px, ${(-y * R) / z}px)`;
      if (selHeld) { // the secret: flick the stick while select is down
        actions.stick?.(0, 0);
        const dir = k < 0.6 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : (y > 0 ? 'u' : 'd');
        if (dir && dir !== comboDir) { comboUsed = true; actions[COMBO[dir]]?.(); }
        comboDir = dir; return;
      }
      actions.stick?.(x, y);
    };
    jy.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { jy.setPointerCapture(id); } catch (_) {} jy.classList.add('on'); move(e); });
    jy.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; comboDir = null; jy.classList.remove('on'); knob.style.transform = ''; actions.stick?.(0, 0); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => jy.addEventListener(ev, end));
  });
  root.querySelectorAll('[data-pad]').forEach((b) => {
    const f = actions[b.dataset.pad], instant = b.classList.contains('pad-btn');
    if (!f) { b.disabled = true; return; }
    if (b.dataset.pad === 'ride') { // select: a tap switches carts; held down, it's the shift key for the stick
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); selHeld = true; comboUsed = false; comboDir = null; b.classList.add('on'); });
      const up = () => { if (!selHeld) return; selHeld = false; b.classList.remove('on'); if (!comboUsed) f(); };
      ['pointerup', 'pointercancel'].forEach((ev) => b.addEventListener(ev, up));
      b.addEventListener('click', (e) => { if (!e.detail) f(); }); // keyboard
      return;
    }
    const flash = () => { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120); };
    if (instant) b.addEventListener('pointerdown', (e) => { e.preventDefault(); flash(); f(); });
    b.addEventListener('click', (e) => { if (instant && e.detail) return; flash(); if (b.dataset.pad === 'chronicle') setOpen(false); f(); });
  });
  root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { const f = actions[b.dataset.act]; if (!f) return; if (b.dataset.act !== 'ride') setOpen(false); f(); }));
  // keep the world from reacting to taps on the menu, and close on outside click / Escape
  ['pointerdown', 'touchstart', 'wheel'].forEach((ev) => root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
  addEventListener('pointerdown', (e) => { if (root.classList.contains('open') && !root.contains(e.target)) setOpen(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  return { root, open: () => setOpen(true), close: () => setOpen(false), toggle: (i) => root.querySelectorAll('.ix-h')[i]?.click() };
}
