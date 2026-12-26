// src/lib/supabase-db.ts
import { supabase } from './supabase';

export const FREE_DOWNLOAD_LIMIT = 3;
const ADMIN_ITEMS_PER_PAGE = 5000;

// ====================================================
// TYPES & INTERFACES
// ====================================================

export interface Video {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  category: string;
  durationSec: number;
  views: number;
  isVip: boolean;
  published: boolean;
  createdAt: string;
}

export interface Photo {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  views: number;
  isVip: boolean;
  published: boolean;
  createdAt: string;
}

export interface Comment {
  id: string;
  videoId: string;
  userId: string;
  body: string;
  anonymous: boolean;
  displayName: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  message: string;
  reply: string | null;
  status: 'open' | 'answered' | 'closed';
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  plan: string;
  blocked: boolean;
  isAdmin: boolean;
  ageConfirmed: boolean;
  createdAt: string;
  subscriptionEndsAt: string | null;
}

export interface AdminStats {
  totalUsers: number;
  activeVip: number;
  totalVideos: number;
  totalPhotos: number;
  totalViews: number;
  totalDownloads: number;
  openTickets: number;
}

export interface LiveState {
  isActive: boolean;
  streamUrl: string | null;
}

export interface VipRequest {
  id: string;
  userId: string;
  userEmail: string;
  paymentMethod: 'moncash' | 'natcash' | string;
  proofUrl: string;
  planName?: string;
  amountUsd?: number;
  durationDays?: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

// ✅ AJOUT : Interface VideoAd (nécessaire pour getVideoAds)
export interface VideoAd {
  id: string;
  videoId: string | null;
  title: string;
  adVideoUrl: string;
  adType: 'pre-roll' | 'mid-roll';
  triggerSeconds: number;
  skipAfter: number;
  resolution: string;
  clickUrl: string | null;
  language: string;
}

// ====================================================
// CONVERTISSEURS / HELPERS
// ====================================================

function toPublicVideo(v: any): Video {
  const viewsValue = v.views ?? 0;
  return {
    id: v.id,
    title: v.title || '',
    description: v.description || '',
    thumbnailUrl: v.thumbnail_url || v.thumbnailUrl || '',
    videoUrl: v.video_url || v.videoUrl || '',
    category: v.category || 'Général',
    durationSec: v.duration_sec || v.durationSec || 0,
    views: typeof viewsValue === 'string' ? parseInt(viewsValue, 10) || 0 : viewsValue,
    isVip: v.is_vip ?? v.isVip ?? false,
    published: v.published ?? true,
    createdAt: v.created_at || v.createdAt || new Date().toISOString(),
  };
}

function toPublicPhoto(p: any): Photo {
  const viewsValue = p.views ?? 0;
  return {
    id: p.id,
    title: p.title || '',
    description: p.description || '',
    imageUrl: p.image_url || p.imageUrl || '',
    category: p.category || 'Général',
    views: typeof viewsValue === 'string' ? parseInt(viewsValue, 10) || 0 : viewsValue,
    isVip: p.is_vip ?? p.isVip ?? false,
    published: p.published ?? true,
    createdAt: p.created_at || p.createdAt || new Date().toISOString(),
  };
}

// ====================================================
// VIDÉOS (PUBLIC)
// ====================================================

export async function getVideos(options?: { q?: string; category?: string }): Promise<Video[]> {
  let query = supabase.from('video_catalog').select('*').eq('published', true).order('created_at', { ascending: false }).limit(100);

  if (options?.category) {
    query = query.eq('category', options.category);
  }
  if (options?.q) {
    query = query.or(`title.ilike.%${options.q}%,description.ilike.%${options.q}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(toPublicVideo);
}

export async function getTrendingVideos(): Promise<Video[]> {
  const { data, error } = await supabase
    .from('video_catalog')
    .select('*')
    .eq('published', true)
    .order('views', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data || []).map(toPublicVideo);
}

export async function getVideo(id: string): Promise<Video | null> {
  const { data, error } = await supabase.from('video_catalog').select('*').eq('id', id).single();
  if (error) return null;
  return toPublicVideo(data);
}

export async function registerView(videoId: string) {
  try {
    const { error } = await supabase.rpc('increment_video_views', { video_id: videoId });
    if (error) throw error;
  } catch (err) {
    console.warn('Failed to register video view:', err);
  }
}

export async function requestDownload(
  videoId: string,
  _userId: string,
  _isVip: boolean,
  _freeDownloadsUsed: number
): Promise<{ url: string; remaining: number }> {
  // The database RPC reads the authenticated user, checks their current plan,
  // locks the account row, applies the quota and inserts the download atomically.
  const { data, error } = await supabase.rpc("request_video_download", {
    p_video_id: videoId,
  });

  if (error) {
    const message = error.message || "";
    if (message.includes("VIP_REQUIRED")) throw new Error("vip_required");
    if (message.includes("DOWNLOAD_LIMIT_REACHED")) throw new Error("quota_exceeded");
    if (message.includes("VIDEO_NOT_AVAILABLE")) throw new Error("Video not found");
    if (message.includes("ACCOUNT_BLOCKED")) throw new Error("account_blocked");
    throw error;
  }

  const result = data as { url?: string; remaining?: number } | null;
  if (!result?.url || typeof result.remaining !== "number") {
    throw new Error("Invalid download response");
  }

  return { url: result.url, remaining: result.remaining };
}

// ====================================================
// PHOTOS (PUBLIC)
// ====================================================

export async function getPhotos(options?: { category?: string }): Promise<Photo[]> {
  let query = supabase.from('photo_catalog').select('*').eq('published', true).order('created_at', { ascending: false }).limit(100);
  if (options?.category) {
    query = query.eq('category', options.category);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(toPublicPhoto);
}

export async function registerPhotoView(photoId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('increment_photo_views', { photo_id: photoId });
    if (error) throw error;
  } catch (err) {
    console.warn('Failed to register photo view:', err);
  }
}

// ====================================================
// COMMENTAIRES
// ====================================================

export async function listComments(videoId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .eq('video_id', videoId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((c: any) => ({
    id: c.id,
    videoId: c.video_id,
    userId: c.user_id,
    body: c.body,
    anonymous: c.anonymous,
    displayName: c.display_name || 'Utilisateur',
    createdAt: c.created_at,
  }));
}

export async function createComment(
  videoId: string,
  userId: string,
  body: string,
  anonymous: boolean,
  displayName: string
) {
  const maxLength = 500;
  if (body.length > maxLength) {
    throw new Error(`Comment cannot exceed ${maxLength} characters`);
  }
  const { error } = await supabase.from('comments').insert({
    video_id: videoId,
    user_id: userId,
    body: body.trim(),
    anonymous,
    display_name: (displayName || 'Utilisateur').substring(0, 100),
  });
  if (error) throw error;
}

// ====================================================
// TICKETS DE SUPPORT (UTILISATEUR)
// ====================================================

export async function listMyTickets(userId: string): Promise<SupportTicket[]> {
  const { data, error } = await supabase
    .from('tickets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((t: any) => ({
    id: t.id,
    userId: t.user_id,
    subject: t.subject,
    message: t.message,
    reply: t.reply,
    status: t.status,
    createdAt: t.created_at,
  }));
}

export async function createTicket(userId: string, subject: string, message: string) {
  const { error } = await supabase.from('tickets').insert({
    user_id: userId,
    subject: subject.substring(0, 200),
    message: message.substring(0, 2000),
    status: 'open',
  });
  if (error) throw error;
}

// ====================================================
// FONCTIONS ADMINISTRATION
// ====================================================

export async function getAdminStats(): Promise<AdminStats> {
  try {
    const { count: userCount } = await supabase.from('users').select('*', { count: 'exact', head: true });
    const { count: vipCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('plan', 'vip')
      .gt('subscription_ends_at', new Date().toISOString());
    const { count: videoCount } = await supabase.from('video_catalog').select('*', { count: 'exact', head: true });
    const { count: photoCount } = await supabase.from('photo_catalog').select('id', { count: 'exact', head: true });
    
    const { data: totalViewsData } = await supabase.rpc('get_total_views');
    
    const { count: downloadCount } = await supabase.from('downloads').select('*', { count: 'exact', head: true });
    const { count: ticketCount } = await supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('status', 'open');

    return {
      totalUsers: userCount ?? 0,
      activeVip: vipCount ?? 0,
      totalVideos: videoCount ?? 0,
      totalPhotos: photoCount ?? 0,
      totalViews: Number(totalViewsData || 0),
      totalDownloads: downloadCount ?? 0,
      openTickets: ticketCount ?? 0,
    };
  } catch (err) {
    console.error('Failed to fetch admin stats:', err);
    return {
      totalUsers: 0,
      activeVip: 0,
      totalVideos: 0,
      totalPhotos: 0,
      totalViews: 0,
      totalDownloads: 0,
      openTickets: 0,
    };
  }
}

// Admin Vidéos CRUD
export async function adminListVideos(page: number = 1): Promise<Video[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from('video_catalog')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map(toPublicVideo);
}

export async function adminCreateVideo(video: Omit<Video, 'id' | 'createdAt' | 'views'>) {
  const { error } = await supabase.from('videos').insert({
    title: video.title.substring(0, 255),
    description: video.description,
    thumbnail_url: video.thumbnailUrl,
    video_url: video.videoUrl,
    category: video.category,
    duration_sec: video.durationSec,
    is_vip: video.isVip,
    published: video.published,
    views: 0,
  });
  if (error) throw error;
}

export async function adminDeleteVideo(id: string) {
  const { error } = await supabase.from('videos').delete().eq('id', id);
  if (error) throw error;
}

// Admin Photos CRUD
export async function adminListPhotos(page: number = 1): Promise<Photo[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from('photo_catalog')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map(toPublicPhoto);
}

export async function adminCreatePhoto(photo: Omit<Photo, 'id' | 'createdAt' | 'views'>) {
  const { error } = await supabase.from('photos').insert({
    title: photo.title.substring(0, 255),
    description: photo.description,
    image_url: photo.imageUrl,
    category: photo.category,
    is_vip: photo.isVip,
    published: photo.published,
    views: 0,
  });
  if (error) throw error;
}

export async function adminDeletePhoto(id: string) {
  const { error } = await supabase.from('photos').delete().eq('id', id);
  if (error) throw error;
}

// Admin Utilisateurs
export async function adminListUsers(page: number = 1): Promise<AdminUser[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map((u: any) => ({
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    plan: u.plan,
    blocked: u.blocked,
    isAdmin: u.is_admin,
    ageConfirmed: u.age_confirmed,
    createdAt: u.created_at,
    subscriptionEndsAt: u.subscription_ends_at,
  }));
}

export async function adminBlockUser(currentUserId: string, targetUserId: string, blocked: boolean) {
  if (currentUserId === targetUserId) {
    throw new Error('Cannot block yourself');
  }
  const { error } = await supabase.from('users').update({ blocked }).eq('id', targetUserId);
  if (error) throw error;
}

// Admin Tickets
export async function adminListTickets(page: number = 1): Promise<SupportTicket[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from('tickets')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map((t: any) => ({
    id: t.id,
    userId: t.user_id,
    subject: t.subject,
    message: t.message,
    reply: t.reply,
    status: t.status,
    createdAt: t.created_at,
  }));
}

export async function adminReplyTicket(id: string, reply: string) {
  const { error } = await supabase.from('tickets').update({ reply: reply.substring(0, 2000), status: 'answered' }).eq('id', id);
  if (error) throw error;
}

// Confirmation d'âge
export async function confirmAge(userId: string) {
  const { error } = await supabase.from('users').update({ age_confirmed: true }).eq('id', userId);
  if (error) throw error;
}

// Bannière d'accueil
export async function getBannerVideo(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('id', 'home_banner_video')
      .single();
    if (error || !data) return '';
    return data.value;
  } catch (err) {
    console.error('Erreur getBannerVideo:', err);
    return '';
  }
}

export async function updateBannerVideo(url: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('app_settings')
      .upsert({ id: 'home_banner_video', value: url.trim(), updated_at: new Date().toISOString() });
    if (error) throw error;
    return true;
  } catch (err) {
    console.error('Erreur updateBannerVideo:', err);
    throw err;
  }
}

export interface SupportContacts {
  whatsappUrl: string;
  telegramUrl: string;
}

const DEFAULT_SUPPORT_CONTACTS: SupportContacts = {
  whatsappUrl: 'https://wa.me/50931310227',
  telegramUrl: 'https://t.me/dg_haitiannud',
};

function sanitizeExternalUrl(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

export async function getSupportContacts(): Promise<SupportContacts> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('id, value')
      .in('id', ['support_whatsapp_url', 'support_telegram_url']);

    if (error || !Array.isArray(data)) {
      return DEFAULT_SUPPORT_CONTACTS;
    }

    const map = new Map<string, string>();
    for (const row of data) {
      if (row && typeof row.id === 'string' && typeof row.value === 'string') {
        map.set(row.id, row.value);
      }
    }

    return {
      whatsappUrl: sanitizeExternalUrl(map.get('support_whatsapp_url'), DEFAULT_SUPPORT_CONTACTS.whatsappUrl),
      telegramUrl: sanitizeExternalUrl(map.get('support_telegram_url'), DEFAULT_SUPPORT_CONTACTS.telegramUrl),
    };
  } catch (err) {
    console.warn('Failed to fetch support contacts from app_settings:', err);
    return DEFAULT_SUPPORT_CONTACTS;
  }
}

// ====================================================
// FONCTIONS DE GESTION DU LIVE
// ====================================================

export async function getLiveStatus(): Promise<LiveState> {
  try {
    const { data, error } = await supabase
      .from('live_status')
      .select('is_active, stream_url')
      .eq('id', 1)
      .single();
    if (error || !data) return { isActive: false, streamUrl: null };
    return { isActive: data.is_active, streamUrl: data.stream_url };
  } catch {
    return { isActive: false, streamUrl: null };
  }
}

export async function updateLiveStatus(isActive: boolean, streamUrl: string | null): Promise<boolean> {
  const { error } = await supabase
    .from('live_status')
    .update({
      is_active: isActive,
      stream_url: isActive ? streamUrl : null,
      started_at: isActive ? new Date().toISOString() : null
    })
    .eq('id', 1);
  if (error) throw error;
  return true;
}

// ====================================================
// FONCTIONS DE GESTION DU SYSTÈME VIP
// ====================================================

function getVipProofObjectPath(proofReference: string | null | undefined): string {
  if (!proofReference) return '';

  // New records store the object path directly. Older records stored a public URL.
  if (!/^https?:\/\//i.test(proofReference)) return proofReference;

  try {
    const url = new URL(proofReference);
    const marker = '/storage/v1/object/public/vip-proofs/';
    const index = url.pathname.indexOf(marker);
    if (index < 0) return '';
    return decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch {
    return '';
  }
}

export async function adminListVipRequests(page: number = 1): Promise<VipRequest[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from('vip_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);

  if (error) throw error;

  const rows = data || [];
  const proofPaths = rows
    .map((request: any) => getVipProofObjectPath(request.proof_url))
    .filter((path: string) => path.length > 0);
  const signedUrlByPath = new Map<string, string>();

  if (proofPaths.length > 0) {
    const { data: signedFiles, error: signingError } = await supabase.storage
      .from('vip-proofs')
      .createSignedUrls(proofPaths, 10 * 60);

    if (signingError) throw signingError;

    for (const file of signedFiles || []) {
      if (file.path && file.signedUrl) {
        signedUrlByPath.set(file.path, file.signedUrl);
      }
    }
  }

  return rows.map((r: any) => {
    const proofPath = getVipProofObjectPath(r.proof_url);
    return {
      id: r.id,
      userId: r.user_id,
      userEmail: r.user_email,
      paymentMethod: r.payment_method,
      proofUrl: signedUrlByPath.get(proofPath) || '',
      planName: r.plan_name || 'Formule Unique',
      amountUsd: r.amount_usd || 20,
      durationDays: r.duration_days || 30,
      status: r.status,
      createdAt: r.created_at,
    };
  });
}

export async function adminProcessVipRequest(
  requestId: string, 
  userId: string, 
  action: 'approved' | 'rejected', 
  daysDuration: number = 30
) {
  const { error: requestError } = await supabase
    .from('vip_requests')
    .update({ status: action })
    .eq('id', requestId);

  if (requestError) throw requestError;

  if (action === 'approved') {
    const subscriptionEndsAt = new Date();
    subscriptionEndsAt.setDate(subscriptionEndsAt.getDate() + daysDuration);

    const { error: userError } = await supabase
      .from('users')
      .update({
        plan: 'vip',
        subscription_ends_at: subscriptionEndsAt.toISOString()
      })
      .eq('id', userId);

    if (userError) throw userError;
  }
}

// ====================================================
// PUBLICITÉS
// ====================================================

export async function getVideoAds(videoId: string, lang: string = "fr"): Promise<VideoAd[]> {
  try {
    let query = supabase.from('video_ads').select('*').eq('is_active', true);
    
    if (videoId) {
      query = query.or(`video_id.eq.${videoId},video_id.is.null`);
    } else {
      query = query.is('video_id', null);
    }

    const { data, error } = await query.order('trigger_seconds', { ascending: true });
    if (error) throw error;
    
    const filtered = (data || []).filter((a: any) => 
      !a.language || a.language === lang || a.language === 'fr'
    );

    return filtered.map((a: any) => ({
      id: a.id,
      videoId: a.video_id,
      title: a.title,
      adVideoUrl: a.ad_video_url,
      adType: a.ad_type,
      triggerSeconds: a.trigger_seconds,
      skipAfter: a.skip_after,
      resolution: a.resolution,
      clickUrl: a.click_url,
      language: a.language
    }));
  } catch (err) {
    console.warn("Erreur chargement pubs:", err);
    return [];
  }
}