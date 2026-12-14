// 망태 탈출 미니게임 화면 (그리기·입력만, 규칙은 sack.js)
// 순서: 조작 방식 고르기(태블릿: 기울이기/버튼, PC: 시작) → 7초 흔들기 → 결과 1초 → onEnd('win'|'lose')
// 기울이기는 버튼을 누른 순간 권한을 요청하고, 센서 값이 실제로 들어온 뒤부터 시간을 셈. 거부·미지원·값 없음 → 바로 버튼 조작
import { SACK, makeSack, startSack, feedSack, tickSack, nextSide } from './sack.js';

export function createSackUI({ touch, makeTilt, sfx, onEnd }) {
  let root = null, s = null, mode = null, phase = 'off', endT = 0, shownT = -1;
  const $ = sel => root.querySelector(sel);
  const tilt = makeTilt(reason => toButtons(reason === 'denied' ? '기울기 권한이 없어 버튼으로 흔들어요.' : '기울기 센서를 쓸 수 없어 버튼으로 흔들어요.'));

  function build() {
    root = document.createElement('div');
    root.id = 'sack';
    root.innerHTML = `<style>
      #sack .sk{margin-top:29vh;background:linear-gradient(#422619fa,#261610fa);border:3px solid #ffcd76;box-shadow:0 0 0 6px #351808,0 12px 30px #180900aa;border-radius:26px}
      #sack .st{letter-spacing:-1px;color:#fff0c8}
      #sack .st:before,#sack .st:after{content:' ✦ ';color:#efa345}
      #sack .bar{position:relative}
      #sack .bar:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent calc(100% - 3px),#533218 0) 0 0 / calc(100% / ${SACK.swings}) 100%}
      #sack .time.urgent{color:#ff9973}
      #sack .bar i{background:repeating-linear-gradient(115deg,#3cb89c 0 14px,#60d3ac 14px 28px)}
      #sack .tb button,#sack .choose button{border:2px solid #ffc877;background:#69391d;box-shadow:0 5px #140c08}
      #sack .choose .main,#sack:has(.l.go) .bl,#sack:has(.r.go) .br{background:#ffcb66;color:#321909;font-weight:bold}
      #sack:not(.sk-pick) .ss{display:none}
      @media(max-height:460px){#sack .sk{margin-top:14vh;padding:10px 18px}}
    </style><canvas></canvas><div class="sk wood">
      <div class="st">망태할배에게 붙잡혔어요!</div>
      <div class="ss">${SACK.time}초 안에 좌우로 번갈아 ${SACK.swings}번 흔들어요!</div>
      <div class="choose"></div>
      <div class="play">
        <div class="dirs"><b class="l">◀</b><div class="bar"><i></i></div><b class="r">▶</b></div>
        <div class="time"></div><div class="guide"></div>
        <div class="tb"><button class="bl">◀ 왼쪽</button><button class="sw"></button><button class="br">오른쪽 ▶</button></div>
      </div>
      <div class="res"></div></div>`;
    document.body.append(root);
    const hold = (sel, v) => $(sel).addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); push(v); });
    hold('.bl', -1); hold('.br', 1);
    $('.sw').addEventListener('click', e => { e.stopPropagation(); mode === 'tilt' ? toButtons() : useTilt(); });
  }
  // Look up through a flared woven bamboo basket. Paint once per encounter.
  function paint() {
    const c=$('canvas'), w=c.width=innerWidth, h=c.height=innerHeight, g=c.getContext('2d');
    g.translate(w/2,h*.21); g.scale(h/540,h/900);
    const disk=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
    const sky=g.createLinearGradient(0,-120,0,120);
    sky.addColorStop(0,'#42768a');sky.addColorStop(1,'#ffe399');
    disk(0,0,150,sky);disk(38,-22,36,'#fff4bf');
    for(const x of [-110,66]) for(let i=0;i<4;i++) disk(x+i*19,33+9*Math.cos(i*2),21,'#fff2cf');
    const sector=(a,b,r,t,fill)=>{
      g.beginPath();g.arc(0,0,r,a,b);g.arc(0,0,t,b,a,true);g.closePath();g.fillStyle=fill;g.fill();
    };
    const da=Math.PI/18;
    for(let r=132,j=0;r<Math.hypot(w*540/h,900);r*=1.18,j++){
      const end=r*1.181;
      for(let i=0;i<36;i++){
        const a=i*da,b=a+da;
        const across=(i+j)%2;
        sector(a,b+.001,r,end,'#35190e');
        const grad=across?g.createRadialGradient(0,0,r,0,0,end):
          g.createLinearGradient(r*Math.cos(a),r*Math.sin(a),r*Math.cos(b),r*Math.sin(b));
        const colors=across?['#4c2112','#d58b43','#ad6029','#713819','#391609']:['#431e0e','#ad5c28','#cf843b','#89431d','#462012'];
        colors.forEach((v,k)=>grad.addColorStop([0,.12,.43,.84,1][k],v));
        sector(a+.002,b-.002,r,end,grad);
        for(let k=1;k<7;k++){
          const f=k/7,col=k%2?'#ffda852b':'#36150d33';
          if(across)sector(a,b,r*(1+.18*f),r*(1+.18*f+.004),col);
          else sector(a+da*f,a+da*f+.003,r,end,col);
        }
        if((i*23+j*7)%5===0)disk(r*Math.cos(a),r*Math.sin(a),r*.012,'#ffdf8b');
      }
    }
    for(let k=0;k<96;k++)sector(k*.06545,(k+1)*.06545,115,141,k%2?'#864116':'#e7a44a');
    const glow=g.createRadialGradient(0,0,75,0,0,860);
    glow.addColorStop(0,'#fff2ad55');glow.addColorStop(.28,'#ffbf5005');glow.addColorStop(1,'#180908ef');
    disk(0,0,3000,glow);
  }
  function open() {
    if (!root) build();
    paint();
    s = makeSack(); mode = null; phase = 'pick'; endT = 0; shownT = -1;
    root.className = 'on sk-pick';
    $('.choose').innerHTML = '';
    const btn = (text, fn, main) => { const b = document.createElement('button'); b.textContent = text; if (main) b.className = 'main'; b.addEventListener('click', e => { e.stopPropagation(); fn(); }); $('.choose').append(b); };
    if (touch) { btn('기울여서 흔들기', useTilt, true); btn('버튼으로 흔들기', () => toButtons()); }
    else btn('시작하기 (스페이스)', () => begin('keys'), true);
    addEventListener('keydown', onKey, true);
    sfx.grumble?.();
  }
  const begin = m => {
    mode = m || mode;
    if (phase === 'pick' || phase === 'wait') { phase = 'play'; root.classList.remove('sk-pick'); startSack(s); }
    s.paused = false; draw();
  };
  function useTilt() { // 사용자 입력(버튼) 안에서 권한 요청 → 값이 들어오면 시작
    mode = 'tilt';
    if (phase === 'pick') { phase = 'wait'; root.classList.remove('sk-pick'); }
    else s.paused = true; // 흔들던 중 바꿈: 센서 준비 동안 시간 멈춤
    tilt.start(); draw();
  }
  function toButtons(msg) {
    tilt.stop();
    if (phase === 'off' || phase === 'end') return;
    mode = touch ? 'touch' : 'keys';
    begin(); if (msg) $('.guide').textContent = msg;
    shownT = msg ? 2.2 : -1;
  }
  function push(v) {
    if (phase !== 'play' || mode === 'tilt') return;
    if (feedSack(s, v)) swung();
  }
  const swung = () => { sfx.sackSwing?.(); $('canvas').style.transform = `rotate(${s.side * 1.6}deg) scale(1.05)`; };
  function onKey(e) {
    if (phase === 'off') return;
    e.stopPropagation(); // 미니게임 동안 게임 단축키 막음
    if (e.repeat) return;
    if (phase === 'pick' && !touch && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); begin('keys'); return; }
    if (phase === 'end' && !touch && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); close(); return; }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') push(-1);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') push(1);
  }
  function draw() {
    const tiltOn = mode === 'tilt';
    root.classList.toggle('sk-tilt', tiltOn);
    $('.bar i').style.width = `${Math.round(s.gauge * 100)}%`;
    $('.time').textContent = phase === 'wait' || s.paused ? '센서를 준비하고 있어요…' : `흔들기 ${s.swings}/${SACK.swings}　·　남은 시간 ${Math.ceil(s.t)}초`;
    $('.time').classList.toggle('urgent', s.t <= 2 && !s.paused);
    const want = nextSide(s);
    $('.l').classList.toggle('go', want <= 0); $('.r').classList.toggle('go', want >= 0);
    if (shownT < 0) $('.guide').textContent = tiltOn ? '태블릿을 좌우로 기울여 탈출하세요!' : touch ? '◀ ▶ 버튼을 번갈아 눌러 탈출하세요!' : 'A·D 키나 ← → 키를 번갈아 눌러 탈출하세요!';
    $('.sw').textContent = tiltOn ? '버튼으로 하기' : '기울여서 하기';
    $('.sw').style.display = touch ? '' : 'none';
  }
  // 매 프레임 (main 루프). 반환: 진행 중이면 true
  function step(dt) {
    if (phase === 'off') return false;
    if (phase === 'end') {
      if (touch && (endT -= dt) <= 0) close(); // PC는 '계속하기'(스페이스)를 눌러야 닫음 → 그 입력으로 마우스 시점 다시 잠금
      return true;
    }
    if (phase === 'wait' && tilt.ready) begin();
    if (phase === 'play' && mode === 'tilt' && s.paused && tilt.ready) s.paused = false;
    if (phase === 'play' && mode === 'tilt' && tilt.ready && feedSack(s, tilt.value)) swung();
    tickSack(s, dt);
    if (shownT > 0 && (shownT -= dt) <= 0) shownT = -1;
    if (phase !== 'pick') draw();
    if (s.done) {
      phase = 'end'; endT = SACK.show; tilt.stop();
      root.classList.add('sk-end');
      $('.res').textContent = s.done === 'win' ? '망태에서 탈출했어요!' : '빠져나오지 못했어요…';
      if (!touch) { const b = document.createElement('button'); b.className = 'main'; b.textContent = '계속하기 (스페이스)'; b.addEventListener('click', e => { e.stopPropagation(); close(); }); $('.res').append(document.createElement('br'), b); }
      if (s.done === 'win') sfx.sackOut?.();
    }
    return true;
  }
  function close() {
    const r = s?.done || 'lose';
    phase = 'off'; tilt.stop(); removeEventListener('keydown', onKey, true);
    if (root) { root.className = ''; $('canvas').style.transform = ''; }
    onEnd(r);
  }
  addEventListener('pagehide', () => tilt.stop());
  // 다른 앱·탭으로 갔다 오면: 숨어 있는 동안 남은 시간이 줄지 않음 (센서 준비 중 멈춤과 따로 기억)
  let hiddenPause = false;
  document.addEventListener('visibilitychange', () => {
    if (phase !== 'play' || !s) return;
    if (document.hidden) { if (!s.paused) { s.paused = true; hiddenPause = true; } }
    else if (hiddenPause) { hiddenPause = false; s.paused = mode === 'tilt' && !tilt.ready; }
  });
  return {
    open, step,
    get active() { return phase !== 'off'; },
    get state() { return s && { ...s, mode, phase }; },
    push, // QA·디버그: 버튼 한 번 누름과 같음
  };
}
