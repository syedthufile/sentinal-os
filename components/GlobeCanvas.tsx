"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, Environment, useTexture, useHelper } from "@react-three/drei";
import * as THREE from "three";

// A basic rotating Earth component
function Earth() {
  const earthRef = useRef<THREE.Mesh>(null);
  
  // Rotating the earth slowly
  useFrame(({ clock }) => {
    if (earthRef.current) {
      earthRef.current.rotation.y = clock.getElapsedTime() * 0.05;
    }
  });

  return (
    <mesh ref={earthRef} rotation={[0, 0, 0]}>
      {/* Increased segments for smoother sphere */}
      <sphereGeometry args={[2, 64, 64]} />
      
      {/* A dark, holographic/wireframe-like material to look futuristic. 
          We use a standard material with nice colors and emissive properties. */}
      <meshStandardMaterial 
        color="#02142e"
        emissive="#08305c"
        emissiveIntensity={0.6}
        roughness={0.5}
        metalness={0.8}
        wireframe={true}
        transparent={true}
        opacity={0.6}
      />
    </mesh>
  );
}

// Inner solid earth to block stars showing through the wireframe
function InnerEarth() {
  const innerRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (innerRef.current) {
      innerRef.current.rotation.y = clock.getElapsedTime() * 0.05;
    }
  });
  
  return (
    <mesh ref={innerRef}>
      <sphereGeometry args={[1.95, 32, 32]} />
      <meshStandardMaterial 
        color="#01081a"
        roughness={0.9}
        metalness={0.1}
      />
    </mesh>
  );
}

// Atmosphere glow
function Atmosphere() {
  const meshRef = useRef<THREE.Mesh>(null);

  // Custom shader for atmosphere edge glow
  const customMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.65 - dot(vNormal, vec3(0, 0, 1.0)), 4.0);
          gl_FragColor = vec4(0.0, 0.8, 1.0, 1.0) * intensity;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
  }, []);

  return (
    <mesh ref={meshRef} scale={[1.15, 1.15, 1.15]}>
      <sphereGeometry args={[2, 64, 64]} />
      <primitive object={customMaterial} attach="material" />
    </mesh>
  );
}

// Data Nodes floating around Earth
function DataNodes() {
  const groupRef = useRef<THREE.Group>(null);
  
  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.getElapsedTime() * 0.08;
      groupRef.current.rotation.x = Math.sin(clock.getElapsedTime() * 0.2) * 0.2;
    }
  });

  const nodes = useMemo(() => {
    const temp = [];
    for (let i = 0; i < 30; i++) {
      const phi = Math.acos(-1 + (2 * i) / 30);
      const theta = Math.sqrt(30 * Math.PI) * phi;
      
      const r = 2.2 + Math.random() * 0.3;
      const x = r * Math.cos(theta) * Math.sin(phi);
      const y = r * Math.sin(theta) * Math.sin(phi);
      const z = r * Math.cos(phi);
      
      const color = Math.random() > 0.8 ? "#f87171" : "#38bdf8"; // mostly blue, some red (anomalies)
      
      temp.push(
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshBasicMaterial color={color} />
        </mesh>
      );
    }
    return temp;
  }, []);

  return <group ref={groupRef}>{nodes}</group>;
}

export default function GlobeCanvas() {
  return (
    <div className="w-full h-full absolute inset-0 -z-10">
      <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
        <color attach="background" args={['#020617']} />
        
        {/* Cinematic Lighting */}
        <ambientLight intensity={0.2} color="#ffffff" />
        <directionalLight position={[5, 3, 5]} intensity={2} color="#38bdf8" />
        <directionalLight position={[-5, -3, -5]} intensity={0.5} color="#2dd4bf" />
        <pointLight position={[0, 0, 0]} intensity={1} color="#f87171" distance={5} />

        {/* Space environment */}
        <Stars radius={100} depth={50} count={3000} factor={4} saturation={0} fade speed={1} />
        
        {/* Core elements */}
        <InnerEarth />
        <Earth />
        <Atmosphere />
        <DataNodes />

        <OrbitControls 
          enablePan={false} 
          enableZoom={true} 
          minDistance={3} 
          maxDistance={10} 
          autoRotate={false} 
          dampingFactor={0.05}
        />
      </Canvas>
    </div>
  );
}
