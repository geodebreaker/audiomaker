let rate = 44100; // dont change here
let secs = 4; // dont change here
let autoplay = true; // dont change here

let editor;
document.addEventListener('DOMContentLoaded', () => {
  editor = ace.edit("editor", {
    theme: "ace/theme/monokai",
    mode: "ace/mode/javascript",
    fontSize: 16,
    showPrintMargin: false,
    tabSize: 2,
    useSoftTabs: true,
  });
  editor.setValue(localStorage.code || defaultcode);
  let cooldown = null;
  editor.session.on("change", () => {
    localStorage.code = editor.getValue();
    if (autoplay) {
      clearTimeout(cooldown);
      cooldown = setTimeout(play, 1e3);
    }
  });
  document.querySelector('#auto').addEventListener('change', e => {
    autoplay = e.target.checked;
  });
  autoplay = document.querySelector('#auto').checked;
  document.querySelector('#len').addEventListener('change', e => {
    secs = parseInt(e.target.value);
  });
});

let buffer = null;
function render() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    rate = audioCtx.sampleRate;

    let orig = new Array(rate * secs).fill(0);
    let fn = new Function('v', 'i', 'a', editor.getValue());
    buffer = orig.map(fn).map(x => x * .2);

    return audioCtx;
  } catch (e) { }
}

let playing = null;
function play() {
  try {
    const audioCtx = render();

    const audiobuffer = audioCtx.createBuffer(1, buffer.length, rate);
    const buffering = audiobuffer.getChannelData(0);
    for (let i = 0; i < buffering.length; i++) {
      buffering[i] = buffer[i];
    }

    const source = audioCtx.createBufferSource();
    source.loop = true;
    source.buffer = audiobuffer;
    if (playing) playing.stop();
    source.connect(audioCtx.destination);
    source.start();
    playing = source;
  } catch (e) { }
}

function save() {
  if (!buffer) render();
  if (!buffer) return;
  let enc = new lamejs.Mp3Encoder(1, rate, 128);
  let data = [];
  data.push(enc.encodeBuffer(new Int16Array(buffer.length)
    .map((_, i) => buffer[i] * 32768)));
  data.push(enc.flush());
  let url = URL.createObjectURL(new Blob(data, { type: 'audio/mp3' }));
  let l = document.createElement('a');
  l.href = url;
  l.download = 'audio.mp3';
  l.click();
}

let tonecache = {};
function tone(note, ahz = 440) {
  let id = note + ';' + ahz;
  if (tonecache[id]) return tonecache[id];
  return tonecache[id] = ahz * 2 ** (note / 12);
}

let sincache = {};
function sin(freq, i) {
  let id = freq + ';' + i;
  if (sincache[id]) return sincache[id];
  return sincache[id] = Math.sin(2 * Math.PI * freq * i / rate)
}

let defaultcode = `// "i" is used for the index
// "rate" is the sample rate
// and "tone" and "sin" and functions

// segmentent it to make a sequence
let s = Math.floor(i / rate);
i = i % rate;
if (s == 3 && i > 0.5 * rate) {
  s = 4;
  i -= 0.5 * rate;
}

// bitcrush, disabled
// i = Math.floor(i / 4) * 8;

// song data
let chord = [0, 4, 7, 11];
let shift = [2, 5, 3, 2, 3][s];

// shift notes away to make it sound nice
let x = 0;
chord.forEach(y => x += sin(tone(y + shift - i / rate / 40), i));
chord.forEach(y => x += sin(tone(y + shift + i / rate / 40), i));

// this decay doesnt work yet, need to figure out the math
let decay = i / rate;
decay = 2 - decay * decay;

// make it a bit quieter
let sound = x / 5 * Math.max(decay, 1);
return sound;`;