// Export the exact gallery decoder circuit (as the app builds it) to GLB,
// so the hero animation can be rendered from the real geometry and wires.
const puppeteer = require('puppeteer-core');
const fs = require('fs');

(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: 'new', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--window-size=1280,800'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 800 });
  const boot = async () => {
    await p.goto('http://127.0.0.1:8765/app.html', { waitUntil: 'load' });
    for (let i = 0; i < 4; i++) { try { await p.waitForSelector('#loading.done', { timeout: 60000 }); break; } catch { if (i === 3) throw new Error('boot'); await p.reload({ waitUntil: 'load' }); } }
  };
  await boot();
  await new Promise(r => setTimeout(r, 1000));

  const b64 = await p.evaluate(async () => {
    const THREE = await import('three');
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const cf = window.circuitdynamix;
    const { SAMPLE_7SEG } = await import('./js/autobuild.js');
    cf.buildFromNetlist(SAMPLE_7SEG, 'the gallery');
    await new Promise(r => setTimeout(r, 600));

    // a clean scene holding exactly the circuit: parts + real wire tubes
    const root = new THREE.Scene();
    for (const part of cf.parts.values()) {
      part.group.name = `PART_${part.type}_${part.id}`;
      // drop the invisible click-target spheres on every pin before exporting
      const junk = [];
      part.group.traverse(o => { if (o.isMesh && o.material && o.material.visible === false) junk.push(o); });
      for (const o of junk) { o.parent.remove(o); o.geometry?.dispose(); }
      root.attach(part.group);
    }
    for (const w of cf.wires.values()) {
      w.mesh.material.emissiveMap = null;        // freeze: no animated flow textures
      w.mesh.material.emissiveIntensity = 0;
      w.mesh.name = `WIRE_${w.id}`;
      root.attach(w.mesh);
      w.ends.forEach((e, i) => { e.material = w.mesh.material; e.name = `WIREEND_${w.id}_${i}`; root.attach(e); });
    }
    const glb = await new Promise((resolve, reject) => {
      new GLTFExporter().parse(root, resolve, reject, { binary: true, onlyVisible: true });
    });
    const bytes = new Uint8Array(glb);
    let bin = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  });
  fs.writeFileSync('C:/Users/micha/OneDrive/Documents/sciencefair/circuitsimulation/blender/hero_scene.glb', Buffer.from(b64, 'base64'));
  console.log('exported', Math.round(Buffer.from(b64, 'base64').length / 1024), 'KB');
  await b.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
