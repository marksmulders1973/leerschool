// ZooModel — laadt één glTF-model uit de AssetRegistry, normaliseert het
// (schaal naar targetHeight + voeten op de grond), zet schaduwen aan en speelt
// animaties. Met `wander` (straal in units) gaat een dier rondscharrelen binnen
// zijn verblijf: het loopt naar een willekeurig punt (Walk), rust dan even
// (Idle/Eten), en herhaalt — zo komt het park tot leven. useGLTF cachet het
// model: elk bestand wordt maar één keer geladen, ook al staan er tien vossen.
import { Component, startTransition, useEffect, useMemo, useRef } from "react";
import { track } from "../../utils.js";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import { Box3, Vector3, SRGBColorSpace, Color } from "three";
import { SkeletonUtils } from "three-stdlib";
import { getAsset } from "./AssetRegistry";

// Clip-keuze op naam (Quaternius: Walk/Idle/Idle_2/Eating/…). Valt terug op
// de eerste beschikbare clip als een naam ontbreekt.
// Vindt een clip op naam. Werkt voor zowel "Walk"/"Idle" (Quaternius-dieren) als
// "Armature|TRex_Walk" (geconverteerde dino's): exact, anders eindigt-op-keyword.
function kies(names, ...voorkeur) {
  for (const v of voorkeur) {
    const lv = v.toLowerCase();
    let hit = names.find((n) => n.toLowerCase() === lv);
    if (!hit) hit = names.find((n) => {
      const ln = n.toLowerCase();
      return ln.endsWith("_" + lv) || ln.endsWith("|" + lv) || ln.endsWith(lv);
    });
    if (hit) return hit;
  }
  return null;
}

// 🛟 Eén model dat niet laadt mag het park niet omgooien (15 dec 2026). Aanleiding: een gele bloem
// (4 kB) kwam op wankel internet niet binnen ("Could not load …flower_yellowA.glb: Failed to fetch")
// en het hele park ging naar "Het park wil even niet laden". Nu: het ene model blijft even weg, na
// 4 seconden één nieuwe poging (useGLTF onthoudt anders de mislukte poging), en lukt dat ook niet
// dan staat er op die plek niets. Meetpunt: `model_hersteld` (bestand), één keer per bestand per
// sessie; bewust geen `app_fout`, want er valt geen scherm om.
const gemeldeModellen = new Set();
function meldModel(url, error) {
  if (!url || gemeldeModellen.has(url)) return;
  gemeldeModellen.add(url);
  try {
    const r = track("model_hersteld", { bestand: String(url).split("/").pop().slice(0, 40), fout: String(error?.message || "").replace(/https?:\/\/\S+/g, "(url)").slice(-40) });
    if (r && typeof r.catch === "function") r.catch(() => {});
  } catch { /* meten mag nooit zelf iets stukmaken */ }
}

class ModelVangnet extends Component {
  constructor(props) {
    super(props);
    this.state = { fout: false, poging: 0 };
  }

  static getDerivedStateFromError() {
    return { fout: true };
  }

  componentDidCatch(error) {
    meldModel(this.props.url, error);
    if (this.state.poging >= 1) return;
    this.timer = setTimeout(() => {
      try { useGLTF.clear(this.props.url); } catch { /* opnieuw proberen is extra, geen vereiste */ }
      // als overgang: het park blijft zichtbaar terwijl het ene model opnieuw wordt opgehaald
      startTransition(() => this.setState((s) => ({ fout: false, poging: s.poging + 1 })));
    }, 4000);
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    return this.state.fout ? null : this.props.children;
  }
}

export default function ZooModel(props) {
  const url = getAsset(props.assetId)?.url;
  return (
    <ModelVangnet url={url}>
      <ZooModelBinnen {...props} />
    </ModelVangnet>
  );
}

function ZooModelBinnen({ assetId, position = [0, 0, 0], rotation = 0, wander = 0 }) {
  const asset = getAsset(assetId);
  const { scene, animations } = useGLTF(asset.url);
  const cloned = useMemo(() => SkeletonUtils.clone(scene), [scene]);

  const { scale, yOffset } = useMemo(() => {
    // Sommige (geconverteerde) skinned modellen geven een onbetrouwbare
    // bounding-box → dan een vaste schaal gebruiken i.p.v. normaliseren.
    if (asset.fixedScale != null) {
      return { scale: asset.fixedScale, yOffset: asset.yLift || 0 };
    }
    const box = new Box3().setFromObject(cloned);
    const size = new Vector3();
    box.getSize(size);
    const height = size.y || 1;
    const s = asset.targetHeight / height;
    return { scale: s, yOffset: -box.min.y * s };
  }, [cloned, asset.targetHeight, asset.fixedScale, asset.yLift]);

  useEffect(() => {
    const fallback = asset.fallbackColor ? new Color(asset.fallbackColor) : null;
    const tint = asset.tint ? new Color(asset.tint) : null;
    cloned.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const wasArray = Array.isArray(o.material);
      const mats = wasArray ? o.material : [o.material];
      const out = mats.map((m) => {
        if (!m) return m;
        // Bij een tint het materiaal klonen, zodat we niet het gecachete
        // gedeelde materiaal kleuren (dat zou álle exemplaren tinten).
        const mat = tint ? m.clone() : m;
        if (mat.map) { mat.map.colorSpace = SRGBColorSpace; mat.map.needsUpdate = true; }
        else if (fallback) mat.color = fallback.clone();
        if ("metalness" in mat) mat.metalness = 0;
        if ("roughness" in mat) mat.roughness = Math.max(0.6, mat.roughness ?? 1);
        if (tint && mat.color) mat.color.multiply(tint);
        mat.needsUpdate = true;
        return mat;
      });
      o.material = wasArray ? out : out[0];
    });
  }, [cloned, asset.fallbackColor, asset.tint]);

  const group = useRef();
  const mover = useRef();
  const { actions, names } = useAnimations(animations, group);

  // Onthoud welke clips er zijn + de wander-toestand.
  const clips = useMemo(() => ({
    walk: kies(names, "Walk"),
    idles: [kies(names, "Idle"), kies(names, "Idle_2"), kies(names, "Eating")].filter(Boolean),
    first: names[0],
  }), [names]);
  // speedF (Mark 2026-06-27): elk dier een eigen loop-tempo → natuurlijker beeld.
  const st = useRef({ inited: false, resting: true, rest: 1 + Math.random() * 2, tx: 0, tz: 0, current: null, speedF: 0.8 + Math.random() * 0.5 });

  const speel = (naam) => {
    if (!naam || !actions[naam] || st.current.current === naam) return;
    const prev = st.current.current;
    if (prev && actions[prev]) actions[prev].fadeOut(0.3);
    actions[naam].reset().fadeIn(0.3).play();
    st.current.current = naam;
  };

  // Startanimatie.
  useEffect(() => {
    const start = wander > 0 ? (clips.idles[0] || clips.first) : (asset.defaultClip || clips.idles[0] || clips.first);
    speel(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions]);

  // Rondscharrelen.
  useFrame((_, dt) => {
    if (!wander || !mover.current) return;
    const s = st.current;
    if (s.resting) {
      s.rest -= dt;
      if (s.rest <= 0) {
        // Nieuw doel binnen de straal kiezen → gaan lopen.
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * wander;
        s.tx = Math.cos(a) * r;
        s.tz = Math.sin(a) * r;
        s.resting = false;
        speel(clips.walk || clips.first);
      }
      return;
    }
    const m = mover.current;
    const dx = s.tx - m.position.x;
    const dz = s.tz - m.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.06) {
      // Aangekomen → even rusten (idle/eten).
      s.resting = true;
      s.rest = 1.5 + Math.random() * 3.5;
      speel(clips.idles.length ? clips.idles[Math.floor(Math.random() * clips.idles.length)] : clips.first);
      return;
    }
    const stap = Math.min(dist, dt * 0.7 * s.speedF);
    m.position.x += (dx / dist) * stap;
    m.position.z += (dz / dist) * stap;
    // Vloeiend naar de looprichting draaien (model kijkt langs +Z) i.p.v. instant.
    const doel = Math.atan2(dx, dz);
    let diff = doel - m.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    m.rotation.y += diff * Math.min(1, dt * 6);
  });

  return (
    <group ref={group} position={[position[0], position[1] + yOffset, position[2]]} rotation={[0, rotation, 0]}>
      <group ref={mover}>
        <primitive object={cloned} scale={scale} />
      </group>
    </group>
  );
}
