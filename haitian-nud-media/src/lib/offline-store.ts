// Offline video storage using IndexedDB
// Stores video metadata + video blob for unlimited VIP offline viewing (bounded by browser storage quota)

import { toast } from "sonner";
import i18n from "@/i18n";

const DB_NAME = "haitian-nud-offline";
const DB_VERSION = 1;
const STORE_NAME = "videos";

interface OfflineVideo {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoBlob: Blob;
  durationSec: number;
  category: string;
  downloadedAt: number;
  sizeBytes: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
}

export async function listOfflineVideos(): Promise<OfflineVideo[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn("Offline store not available:", err);
    toast.error(i18n.t("Le stockage hors-ligne n'est pas disponible sur ce navigateur."));
    return [];
  }
}

export async function getOfflineVideo(id: string): Promise<OfflineVideo | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveOfflineVideo(video: Omit<OfflineVideo, "downloadedAt" | "sizeBytes">): Promise<void> {
  try {
    const db = await openDB();

    const entry: OfflineVideo = {
      ...video,
      downloadedAt: Date.now(),
      sizeBytes: video.videoBlob.size,
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const request = store.put(entry);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  } catch (err: any) {
    if (err.name === "QuotaExceededError" || err.message?.toLowerCase().includes("quota")) {
      toast.error(i18n.t("Stockage plein, impossible de sauvegarder la vidéo."));
    } else {
      toast.error(err.message || i18n.t("Erreur lors de la sauvegarde hors-ligne."));
    }
    throw err;
  }
}

export async function deleteOfflineVideo(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

export async function downloadAndSaveVideo(
  videoId: string,
  videoUrl: string,
  title: string,
  description: string,
  thumbnailUrl: string,
  durationSec: number,
  category: string,
  onProgress?: (loaded: number, total: number) => void,
  accessToken?: string
): Promise<void> {
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(videoUrl, {
    mode: "cors",
    headers: Object.keys(headers).length > 0 ? headers : undefined,
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("vip_required");
  }
  if (!response.ok) {
    throw new Error(`Erreur de téléchargement : ${response.status}`);
  }

  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Impossible de lire le flux vidéo");
  }

  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.(loaded, total);
  }

  const blob = new Blob(chunks as BlobPart[]);
  await saveOfflineVideo({
    id: videoId,
    title,
    description,
    thumbnailUrl,
    videoBlob: blob,
    durationSec,
    category,
  });
}

export function getOfflineVideoUrl(video: OfflineVideo): string {
  return URL.createObjectURL(video.videoBlob);
}

export function revokeOfflineVideoUrl(url: string) {
  URL.revokeObjectURL(url);
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export type { OfflineVideo };