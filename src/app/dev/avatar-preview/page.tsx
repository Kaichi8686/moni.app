"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { CameraLookAt } from "@/components/project-office/CameraLookAt";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { DEFAULT_AVATAR_LOOK } from "@/lib/project-office/avatarLooks";

/** 開発用: 認証なしでアバター全身を確認する */
export default function AvatarPreviewPage() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-gradient-to-b from-sky-200 via-sky-100 to-lime-100 p-6">
      <h1 className="mb-4 text-lg font-bold text-zinc-800">Avatar preview (GeoGuessr style)</h1>
      <div className="h-[70vh] w-full max-w-md overflow-hidden rounded-3xl border border-white/60 bg-sky-100/40 shadow-lg">
        <Canvas camera={{ position: [1.15, 0.9, 3.1], fov: 32 }}>
          <CameraLookAt target={[0, 0.55, 0]} />
          <ambientLight intensity={0.95} />
          <hemisphereLight args={["#fff6dc", "#9ec9e8", 0.5]} />
          <directionalLight position={[2.5, 5, 3]} intensity={1.2} color="#fff1d6" castShadow />
          <OfficeAvatar3D look={DEFAULT_AVATAR_LOOK} position={[0, 0, 0]} facing="down" scale={1.05} />
          <ContactShadows position={[0, 0, 0]} opacity={0.3} scale={6} blur={2.4} far={3} />
        </Canvas>
      </div>
    </main>
  );
}
