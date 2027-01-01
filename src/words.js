// Words that can't be in a nickname, a name, a bio or a challenge, because other people see those. Chats aren't checked: they're locked, and only friends can read them.
// The lists are written with every letter moved 13 places (rot13), so nobody has to read them by accident. To add a word, turn it with the same rule.
const turn = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)).split(" ");
// ANYWHERE also counts inside a longer word. ALONE only counts as a word of its own, so Essex, cocktail and class are fine.
const ANYWHERE = turn("nefpuybpu nefruby nffuby onyvw onfgneq ornare ovgpu oybjwbo oylng ohprgn ohxxnxr pnenyub pnmmb puvyqencr pbpxfhpx pbaaneq phzfubg qvpxurnq qvyqb qebywn rwnphy raphyr sntt sbgmr shpx tbiane unaqwbo uhrfbf uherafbua wronp wrorz wrovtn wrobgr wvmm xvyylbhefrys xhxyhkxyna xhenp xhepn xhepr xhepva znevpba znfgheo zvreqn zbyrfg zbgures anwro bqwro cnrqb crqbcu craqrwb cvmqn cvmqrp cvmqha cbwro cbfrerz chffl chgnva chggnan enturnq fpurvff fpuynzcr furznyr fvcgne fyhg fgebamb gbjryurnq genaal hfenav hfgnfn inssnaphy ivnqb jrgonpx juvgrcbjre juber jvpufre mnwro");
const ALONE = turn("nany nahf nefr nff obbo obbof ohyyfuvg pnoeba pnoebarf puvax puvaxf pvtna pvtnav pbpx pbba pbbaf penc phz phag phagf phagl qrovy qvpx qvpxf qlxr snt sntf tbbx tbbxf tbiab urvy uragnv uvgyre ubr ubrf ubzb ubbxre vapry wro wrov wrob xvxr xvxrf xxx xhwn xhe xhein xheir xheiv xheib xlf zreqn zvys zvysf anmv anmvf arteb arbanmv avttn avttnf avttre avttref ahqr ahqrf cnxv crqre crqrepvan crqrev crqreh crqb crqbf cravf cvpxn cvpxr cvpxvpn cvpxb cvpxh cvzc cbea cbeauho cbeab cbeafgne cevpx chgn chgnf chgb encr encrq encvat encvfg encvfgf ergneq ergneqrq ergneqb ergneqf fnybcr fnybcrf frxf frk frkl fuvg fuvgont fuvgr fuvgsnpr fuvgurnq fuvgubyr fuvgf fuvggl fcvp fcvpf fenawr fhxn gubg gvg gvgf gjng gjngf intvan jnax jnaxre jnaxref jnaxvat");
// Ways around it: accents, Cyrillic, numbers for letters, letters repeated or spelled out with dots.
const LIKE = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", 9: "g", "@": "a", $: "s", "!": "i", "|": "i", "\u0111": "dj", "\u0142": "l", "\u00df": "ss" };
const CYRILLIC = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s", ы: "y", я: "ya", ь: "", ю: "yu", й: "j", э: "e" };
const plain = (s) => [...String(s ?? "").normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")].map((c) => LIKE[c] ?? CYRILLIC[c] ?? c).join("");
const once = (w) => w.replace(/(.)\1+/g, "$1");
const twice = (w) => w.replace(/(.)\1{2,}/g, "$1$1"), flat = (list) => list.filter((w) => once(w) === w); // words without a double letter can also be found in a stretched one
const alone = new Set(ALONE), stretched = new Set(flat(ALONE).filter((w) => w.length > 3)), inside = flat(ANYWHERE);
const bad = (w) => alone.has(twice(w)) || stretched.has(once(w)) || ANYWHERE.some((x) => twice(w).includes(x)) || inside.some((x) => once(w).includes(x));
export function rude(words) {
  const raw = String(words ?? "").toLowerCase(), split = (s) => s.split(/[^\p{L}]+/u).filter(Boolean), list = [...split(plain(raw)), ...split(raw)]; // with numbers read as letters, and with numbers left out
  const spelled = split(raw).concat("").concat(/[a-z]/.test(raw) && !/\s\d+\s/.test(raw) ? split(plain(raw)) : []).reduce((out, w) => { if (w.length === 1) out[out.length - 1] += w; else out.push(""); return out; }, [""]).filter((w) => w.length > 2); // f u c k
  return [...list, ...spelled].some(bad);
}
