import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, ArrowUpRight, FileText, Mail } from 'lucide-react';
import { SOCIAL_LINKS, type SocialLinkItem } from '../../data/social-links';
import { RESUME_CONFIG, canActivateResumeKey } from '../../config/resume';
import { createResumeKeyTexture, createSocialBrandKeyTexture } from '../room/proceduralTextures';
import { isClickInteraction } from '../../utils/portfolioLogic';
import { soundEngine } from '../../utils/soundEngine';

type KeyboardKeyId = SocialLinkItem['id'] | 'resume';

interface KeyboardPortalProps {
  onBackToRoom: () => void;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

export const KeyboardPortal: React.FC<KeyboardPortalProps> = ({ onBackToRoom }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [resumeFeedback, setResumeFeedback] = useState<string | null>(null);
  const [mailLinkHighlighted, setMailLinkHighlighted] = useState(false);
  const [mailLinkClicked, setMailLinkClicked] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const pressKeyApiRef = useRef<((id: KeyboardKeyId) => void) | null>(null);
  const lastResumeOpenAtRef = useRef<number>(0);

  const handleEmailAction = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText('24jr1a0581@gmail.com').catch(() => {});
    }
    setResumeFeedback(null);
    setEmailFeedback('Email copied: 24jr1a0581@gmail.com');
    setMailLinkHighlighted(true);
    setMailLinkClicked(false);
  };

  const launchSocialLink = (item: SocialLinkItem) => {
    soundEngine.playClick();

    if (item.id === 'email') {
      handleEmailAction();
    } else {
      setMailLinkHighlighted(false);
      setMailLinkClicked(false);
      setResumeFeedback(null);
    }

    const anchor = document.createElement('a');
    anchor.href = item.url;
    if (item.isExternal) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    anchor.click();
  };

  const launchResumePdf = () => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!canActivateResumeKey(now, lastResumeOpenAtRef.current)) return;
    lastResumeOpenAtRef.current = now;

    soundEngine.playClick();
    setEmailFeedback(null);
    setMailLinkHighlighted(false);
    setMailLinkClicked(false);
    setResumeFeedback('Opening resume PDF in a new tab.');

    const anchor = document.createElement('a');
    anchor.href = RESUME_CONFIG.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || 460;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoftwareGl;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('data-testid', 'keyboard-webgl-canvas');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf7efe5);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    // Centered neatly across all 7 social keys + dedicated 8th RESUME slot
    const camTarget = new THREE.Vector3(0.44, 0.12, -0.22);
    const camDir = new THREE.Vector3(0, 4.35, 3.85).normalize();

    const fitCameraToContainer = (vw: number, vh: number) => {
      const safeW = Math.max(vw, 1);
      const safeH = Math.max(vh, 1);
      const aspect = safeW / safeH;
      camera.aspect = aspect;
      const halfVFov = THREE.MathUtils.degToRad(camera.fov) / 2;
      const tanHalfV = Math.tan(halfVFov);
      const distForHeight = 1.5 / tanHalfV;
      const distForWidth = 4.34 / (tanHalfV * aspect);
      const dist = Math.max(distForHeight, distForWidth);
      camera.position.copy(camTarget).addScaledVector(camDir, dist);
      camera.lookAt(camTarget);
      camera.updateProjectionMatrix();
    };

    fitCameraToContainer(w, h);

    const hemi = new THREE.HemisphereLight(0xfffdf9, 0xe8ded2, 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffdf9, 1.12);
    keyLight.position.set(3.5, 6.2, 4.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const kbGroup = new THREE.Group();
    kbGroup.rotation.x = 0.08;
    scene.add(kbGroup);

    // Beveled anodized rose-pink aluminum chassis (widened +0.88 on right for dedicated RESUME slot)
    const chassisShape = createRoundedRectShape(7.74, 2.68, 0.18);
    const chassisGeo = track(
      new THREE.ExtrudeGeometry(chassisShape, {
        depth: 0.28,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    );
    chassisGeo.rotateX(Math.PI / 2);
    const chassis = new THREE.Mesh(
      chassisGeo,
      track(
        new THREE.MeshStandardMaterial({
          color: 0xe8bfc5,
          roughness: 0.36,
          metalness: 0.22,
        })
      )
    );
    chassis.position.set(0.44, 0.14, 0);
    chassis.receiveShadow = true;
    chassis.castShadow = true;
    kbGroup.add(chassis);

    // Deep Espresso anodized switch plate
    const innerPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.36, 0.04, 2.34)),
      track(new THREE.MeshStandardMaterial({ color: 0x49372d, roughness: 0.52, metalness: 0.24 }))
    );
    innerPlate.position.set(0.44, 0.19, 0);
    kbGroup.add(innerPlate);

    // Coiled aviator USB-C cable exiting rear edge
    const cablePts: THREE.Vector3[] = [new THREE.Vector3(-2.4, 0.08, -1.35)];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const x = -2.4 + t * 1.9;
      const ang = t * Math.PI * 14;
      cablePts.push(new THREE.Vector3(x, 0.08 + Math.sin(ang) * 0.09, -1.56 + Math.cos(ang) * 0.09));
    }
    cablePts.push(new THREE.Vector3(-0.3, 0.08, -2.5));
    const cableMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 48, 0.042, 8, false)),
      track(new THREE.MeshStandardMaterial({ color: 0xb76e79, roughness: 0.52 }))
    );
    kbGroup.add(cableMesh);

    const aviatorConnector = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.085, 0.085, 0.34, 14)),
      track(new THREE.MeshStandardMaterial({ color: 0xa68a78, roughness: 0.28, metalness: 0.72 }))
    );
    aviatorConnector.rotation.z = Math.PI / 2;
    aviatorConnector.position.set(-0.34, 0.08, -1.68);
    kbGroup.add(aviatorConnector);

    // Surrounding tapered sculpted PBT keycaps (Soft Pink, Ivory, & Soft Mint accents)
    const decoKeyGeo = track(new THREE.CylinderGeometry(0.24, 0.31, 0.17, 4));
    decoKeyGeo.rotateY(Math.PI / 4);
    const decoKeyMat = track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.04 })
    );
    const decoInstanced = new THREE.InstancedMesh(decoKeyGeo, decoKeyMat, 26);
    const dummy = new THREE.Object3D();
    let dIdx = 0;
    for (let c = 0; c < 13; c++) {
      [-0.78, 0.78].forEach((zPos, rIdx) => {
        dummy.position.set(-2.92 + c * 0.56, 0.28, zPos);
        dummy.updateMatrix();
        decoInstanced.setMatrixAt(dIdx, dummy.matrix);
        const col =
          rIdx === 0 && c % 2 === 0 ? 0xf3dde0 : rIdx === 1 && c % 3 === 0 ? 0xd4e8d0 : 0xfffdf9;
        decoInstanced.setColorAt(dIdx, new THREE.Color(col));
        dIdx++;
      });
    }
    decoInstanced.instanceMatrix.needsUpdate = true;
    if (decoInstanced.instanceColor) decoInstanced.instanceColor.needsUpdate = true;
    decoInstanced.computeBoundingSphere();
    kbGroup.add(decoInstanced);

    // 7 Interactive Sculpted Social Keys + 1 Dedicated Blush-Pink RESUME Key
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const interactables: THREE.Mesh[] = [];
    const keyMeshes = new Map<
      KeyboardKeyId,
      { group: THREE.Group; topMat: THREE.MeshStandardMaterial; restY: number; pressOffset: number }
    >();

    const heroSkirtGeo = track(new THREE.CylinderGeometry(0.42, 0.51, 0.22, 4));
    heroSkirtGeo.rotateY(Math.PI / 4);
    const heroCapGeo = track(new THREE.BoxGeometry(0.58, 0.036, 0.58));

    SOCIAL_LINKS.forEach((item, index) => {
      const tex = track(createSocialBrandKeyTexture(item.id, maxAniso));
      const skirtMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xe8bfc5,
          roughness: 0.38,
          metalness: 0.05,
        })
      );
      const topMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: tex,
          roughness: 0.26,
          metalness: 0.03,
          emissive: new THREE.Color(0x000000),
        })
      );

      const keyGroup = new THREE.Group();
      const restY = 0.32;
      keyGroup.position.set(-2.64 + index * 0.88, restY, 0);

      const skirtMesh = new THREE.Mesh(heroSkirtGeo, skirtMat);
      skirtMesh.castShadow = true;
      skirtMesh.userData.socialItem = item;
      keyGroup.add(skirtMesh);

      const capMesh = new THREE.Mesh(heroCapGeo, [
        skirtMat,
        skirtMat,
        topMat,
        skirtMat,
        skirtMat,
        skirtMat,
      ]);
      capMesh.position.set(0, 0.115, 0);
      capMesh.castShadow = true;
      capMesh.userData.socialItem = item;
      keyGroup.add(capMesh);

      kbGroup.add(keyGroup);
      interactables.push(capMesh, skirtMesh);
      keyMeshes.set(item.id, { group: keyGroup, topMat, restY, pressOffset: 0 });
    });

    // Dedicated 8th Sculpted Blush-Pink RESUME Key in right-side empty slot (exact hero key dimensions)
    {
      const resumeTex = track(createResumeKeyTexture(maxAniso, RESUME_CONFIG.keyLabel));
      const resumeSkirtMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xde96a7,
          roughness: 0.34,
          metalness: 0.06,
        })
      );
      const resumeTopMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: resumeTex,
          roughness: 0.24,
          metalness: 0.03,
          emissive: new THREE.Color(0x000000),
        })
      );

      const resumeGroup = new THREE.Group();
      const restY = 0.32;
      resumeGroup.position.set(-2.64 + SOCIAL_LINKS.length * 0.88, restY, 0);

      const resumeSkirt = new THREE.Mesh(heroSkirtGeo, resumeSkirtMat);
      resumeSkirt.castShadow = true;
      resumeSkirt.userData.keyId = 'resume' satisfies KeyboardKeyId;
      resumeGroup.add(resumeSkirt);

      const resumeCap = new THREE.Mesh(heroCapGeo, [
        resumeSkirtMat,
        resumeSkirtMat,
        resumeTopMat,
        resumeSkirtMat,
        resumeSkirtMat,
        resumeSkirtMat,
      ]);
      resumeCap.position.set(0, 0.115, 0);
      resumeCap.castShadow = true;
      resumeCap.userData.keyId = 'resume' satisfies KeyboardKeyId;
      resumeGroup.add(resumeCap);

      kbGroup.add(resumeGroup);
      interactables.push(resumeCap, resumeSkirt);
      keyMeshes.set('resume', { group: resumeGroup, topMat: resumeTopMat, restY, pressOffset: 0 });
    }

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let animatingPress = false;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        let stillMoving = false;
        keyMeshes.forEach((entry, id) => {
          const targetRestY =
            id === currentHover
              ? entry.restY + 0.03
              : id === 'email' && highlightedMailKey
                ? entry.restY + 0.025
                : entry.restY;
          if (entry.pressOffset > 0.002) {
            entry.pressOffset *= 0.8;
            entry.group.position.y = entry.restY - entry.pressOffset;
            stillMoving = true;
          } else if (entry.pressOffset !== 0) {
            entry.pressOffset = 0;
            entry.group.position.y = targetRestY;
          }
        });
        animatingPress = stillMoving;
        if (animatingPress) renderDirty = true;

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    let highlightedMailKey = false;
    let currentHover: KeyboardKeyId | null = null;

    const syncKeyVisuals = (hoverId: KeyboardKeyId | null) => {
      keyMeshes.forEach((entry, id) => {
        const isPressing = entry.pressOffset > 0.002;
        if (id === hoverId) {
          entry.topMat.emissive.setHex(id === 'resume' ? 0xf09db0 : 0xa3b18a);
          entry.topMat.emissiveIntensity = id === 'resume' ? 0.28 : 0.24;
          if (!isPressing) entry.group.position.y = entry.restY + 0.03;
        } else if (id === 'email' && highlightedMailKey) {
          entry.topMat.emissive.setHex(0xb76e79);
          entry.topMat.emissiveIntensity = 0.34;
          if (!isPressing) entry.group.position.y = entry.restY + 0.025;
        } else {
          entry.topMat.emissive.setHex(0x000000);
          entry.topMat.emissiveIntensity = 0;
          if (!isPressing) entry.group.position.y = entry.restY;
        }
      });
      canvas.setAttribute('data-hover-key', hoverId ?? '');
    };

    pressKeyApiRef.current = (id) => {
      highlightedMailKey = id === 'email';
      const entry = keyMeshes.get(id);
      if (entry) {
        entry.pressOffset = id === 'resume' ? 0.105 : 0.1;
        entry.group.position.y = entry.restY - entry.pressOffset;
      }
      syncKeyVisuals(currentHover);
      requestRender();
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const updateNdc = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    };

    const resolveHitKey = (
      obj: THREE.Object3D
    ): { keyId: KeyboardKeyId; socialItem: SocialLinkItem | null } | null => {
      if (obj.userData.keyId === 'resume') {
        return { keyId: 'resume', socialItem: null };
      }
      const socialItem = obj.userData.socialItem as SocialLinkItem | undefined;
      if (socialItem) {
        return { keyId: socialItem.id, socialItem };
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      e.stopPropagation();
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      const resolved = hits.length > 0 ? resolveHitKey(hits[0].object) : null;
      const nextId = resolved?.keyId ?? null;

      if (nextId !== currentHover) {
        currentHover = nextId;
        syncKeyVisuals(nextId);
        canvas.style.cursor = nextId ? 'pointer' : 'default';
        requestRender();
      }
    };

    const onPointerLeave = () => {
      if (currentHover !== null) {
        currentHover = null;
        syncKeyVisuals(null);
        canvas.style.cursor = 'default';
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      e.stopPropagation();
      if (!isClickInteraction(downPos, { x: e.clientX, y: e.clientY }, 6)) return;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length === 0) return;

      const resolved = resolveHitKey(hits[0].object);
      if (!resolved) return;

      pressKeyApiRef.current?.(resolved.keyId);
      if (resolved.keyId === 'resume') {
        launchResumePdf();
      } else if (resolved.socialItem) {
        launchSocialLink(resolved.socialItem);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || 420;
      fitCameraToContainer(nw, nh);
      renderer.setSize(nw, nh);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerup', onPointerUp);
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <section
      aria-label="Interactive 3D Social Keyboard"
      className="h-[100dvh] w-full overflow-hidden bg-[#F7EFE5] flex flex-col"
    >
      {/* Top Header */}
      <header className="shrink-0 flex items-center justify-between px-5 py-3 sm:px-8">
        <button
          type="button"
          data-testid="back-to-room-from-keyboard"
          onClick={() => {
            soundEngine.playClick();
            onBackToRoom();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DED2] text-sm font-medium text-[#49372D] hover:border-[#344E41] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#B76E79]" />
          <span>Back to 3D Room</span>
        </button>
      </header>

      {/* Centered 3D Keyboard Stage sized to viewport without vertical scrolling */}
      <main className="relative flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-6 pb-4">
        {!webglUnavailable && (
          <div
            ref={mountRef}
            className="w-full max-w-[960px] flex-1 min-h-0 max-h-[380px] sm:max-h-[430px] rounded-2xl overflow-hidden"
          />
        )}

        <div className="shrink-0 min-h-[56px] w-full max-w-[960px] mt-1 flex items-center justify-center sm:justify-end sm:pr-4">
          {emailFeedback && (
            <div
              role="status"
              data-testid="keyboard-email-feedback"
              data-highlighted={mailLinkHighlighted || mailLinkClicked ? 'true' : 'false'}
              data-mail-clicked={mailLinkClicked ? 'true' : 'false'}
              className={`inline-flex flex-wrap items-center justify-center gap-3 text-xs font-semibold rounded-2xl px-4 py-2.5 transition-all duration-200 ${
                mailLinkClicked
                  ? 'bg-[#FFFDF9] border-2 border-[#344E41] ring-4 ring-[#D4E8D0] text-[#344E41] shadow-md'
                  : mailLinkHighlighted
                    ? 'bg-[#FFFDF9] border-2 border-[#B76E79] ring-4 ring-[#F3DDE0] text-[#344E41] shadow-md'
                    : 'bg-[#FFFDF9] border border-[#E8BFC5] text-[#344E41] shadow-xs'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[#49372D]">
                <Mail className="w-3.5 h-3.5 text-[#B76E79]" />
                <span>{emailFeedback}</span>
              </span>
              <a
                href="https://mail.google.com/mail/?view=cm&fs=1&to=24jr1a0581@gmail.com"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  soundEngine.playClick();
                  setMailLinkHighlighted(true);
                  setMailLinkClicked(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-semibold transition-all duration-150 ${
                  mailLinkClicked
                    ? 'bg-[#344E41] text-[#FFFDF9] ring-4 ring-[#B76E79]/50 shadow-md scale-[1.02]'
                    : mailLinkHighlighted
                      ? 'bg-[#B76E79] text-[#FFFDF9] ring-2 ring-[#B76E79]/40 shadow-sm hover:bg-[#9f5863]'
                      : 'bg-[#F3DDE0] text-[#49372D] hover:bg-[#B76E79] hover:text-[#FFFDF9]'
                }`}
              >
                <span>Open in Gmail</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
          {resumeFeedback && (
            <div
              role="status"
              data-testid="keyboard-resume-feedback"
              className="inline-flex flex-wrap items-center justify-center gap-3 text-xs font-semibold rounded-2xl px-4 py-2.5 bg-[#FFFDF9] border border-[#E8BFC5] text-[#49372D] shadow-xs transition-all duration-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#B76E79]" />
                <span>{resumeFeedback}</span>
              </span>
              <a
                href={RESUME_CONFIG.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => soundEngine.playClick()}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-semibold bg-[#F3DDE0] text-[#49372D] hover:bg-[#B76E79] hover:text-[#FFFDF9] transition-colors"
              >
                <span>Open PDF</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={RESUME_CONFIG.url}
                download={RESUME_CONFIG.fileName}
                onClick={() => soundEngine.playClick()}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-semibold bg-[#FFFDF9] border border-[#E8DED2] text-[#344E41] hover:border-[#344E41] transition-colors"
              >
                <span>Download</span>
              </a>
            </div>
          )}
        </div>
      </main>
    </section>
  );
};
