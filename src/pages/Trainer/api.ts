import api from '../../utils/api';

/** Trainer workspace (/app/trainer/*): the signed-in trainer's own data and the trainer side of bookings. */

export type TrainerStats = {
  total_clients?: number;
  total_sessions?: number;
  completed_today?: number;
  remaining_today?: number;
  today_earnings?: number;
  this_month_earnings?: number;
  cash_due?: number;
  rating_avg?: number | null;
  rating_count?: number;
  completion_rate?: number;
  is_available?: boolean;
  verification_status?: string | null;
  rejection_reason?: string | null;
  profile_completion_pct?: number;
};

export type DashSession = {
  id: string;
  booking_id: string;
  user_id: string;
  client_name?: string | null;
  client_avatar?: string | null;
  scheduled_date?: string;
  scheduled_time: string;
  duration_minutes: number;
  session_type?: string | null;
  location?: string | null;
  status: string;
};

export type PendingBooking = {
  id: string;
  user_id: string;
  client_name?: string | null;
  client_avatar?: string | null;
  package_name?: string | null;
  total_sessions: number;
  session_type?: string | null;
  location?: string | null;
  start_date?: string | null;
  total_amount: number;
  payment_status: string;
  user_notes?: string | null;
  created_at?: string | null;
};

export type Dashboard = {
  stats: TrainerStats;
  today_sessions: DashSession[];
  upcoming_sessions: DashSession[];
  pending_bookings: PendingBooking[];
};

export type Booking = {
  id: string;
  user_id: string;
  user_name?: string | null;
  user_phone?: string | null;
  package_name?: string | null;
  status: string;
  session_type?: string | null;
  total_sessions: number;
  sessions_completed: number;
  sessions_remaining: number;
  start_date?: string | null;
  end_date?: string | null;
  total_amount: number;
  amount_paid?: number;
  payment_status: string;
  payment_method?: string | null;
  location?: string | null;
  user_notes?: string | null;
  created_at?: string | null;
};

export type Session = {
  id: string;
  booking_id?: string;
  user_id?: string;
  user_name?: string | null;
  user_phone?: string | null;
  status: string;
  scheduled_date: string;
  scheduled_time: string;
  duration_minutes?: number;
  session_type?: string | null;
  location?: string | null;
  trainer_notes?: string | null;
};

export type Package = {
  id: string;
  name: string;
  package_type: string;
  total_sessions: number;
  session_duration_mins: number;
  validity_days: number;
  price: number;
  discounted_price?: number | null;
  description?: string | null;
  is_active?: boolean;
  is_popular?: boolean;
};

export type Slot = { id?: string; day_of_week: number; start_time: string; end_time: string; session_type?: string; is_available?: boolean };

export type Certification = { id: string; name: string; issued_by?: string | null; issue_year?: number | null; certificate_url?: string | null; is_verified?: boolean };

export type GalleryImage = { id: string; image_url: string; caption?: string | null };

export type Invitation = {
  affiliation_id: string;
  gym_id: string;
  gym_name: string;
  gym_logo?: string | null;
  status: string;
  role?: string | null;
  commission_pct?: number | null;
  monthly_fee?: number | null;
  message?: string | null;
};

type Env<T> = { data: T };
const d = <T>(p: Promise<{ data: Env<T> }>) => p.then(r => r.data.data);

export const trainer = {
  dashboard: () => d<Dashboard>(api.get('/trainer/dashboard')),
  full: () => d<Record<string, unknown>>(api.get('/trainer/full')),
  bookings: () => d<{ bookings: Booking[] }>(api.get('/trainer-bookings/bookings/my', { params: { role: 'trainer' } })).then(x => x.bookings ?? []),
  sessions: () => d<{ sessions: Session[] }>(api.get('/trainer-bookings/sessions/my', { params: { role: 'trainer' } })).then(x => x.sessions ?? []),
  acceptBooking: (id: string) => api.post(`/trainer-bookings/bookings/${id}/accept`),
  rejectBooking: (id: string, reason?: string) => api.post(`/trainer-bookings/bookings/${id}/reject`, null, { params: reason ? { reason } : {} }),
  recordCash: (id: string, note?: string) => api.post(`/trainer-bookings/bookings/${id}/payment`, { received: true, note: note || undefined }),
  acceptSession: (id: string) => api.post(`/trainer-bookings/sessions/${id}/accept`),
  rejectSession: (id: string) => api.post(`/trainer-bookings/sessions/${id}/reject`),
  setSessionStatus: (id: string, status: 'in_progress' | 'completed' | 'no_show', trainer_notes?: string) =>
    api.patch(`/trainer-bookings/sessions/${id}`, { status, trainer_notes: trainer_notes || undefined }),
  packages: () => d<Package[]>(api.get('/trainer/packages')),
  createPackage: (body: Partial<Package>) => api.post('/trainer/packages', body),
  updatePackage: (id: string, body: Partial<Package>) => api.patch(`/trainer/packages/${id}`, body),
  deletePackage: (id: string) => api.delete(`/trainer/packages/${id}`),
  availability: () => d<Slot[]>(api.get('/trainer/availability')),
  setDay: (day_of_week: number, slots: { start_time: string; end_time: string }[], session_type = 'both') =>
    api.post('/trainer/availability', { day_of_week, is_available: slots.length > 0, session_type, slots }),
  setFlags: (body: { is_available?: boolean; is_available_online?: boolean; is_available_offline?: boolean; accepts_home_visits?: boolean }) =>
    api.patch('/trainer/availability-flags', body),
  setProfessional: (body: { experience_years?: number; experience_level?: string; languages_spoken?: string[] }) => api.patch('/trainer/professional', body),
  setPricing: (body: { single_session_charges?: number; monthly_charges?: number; session_duration_mins?: number }) => api.patch('/trainer/pricing', body),
  setBio: (bio: string) => api.patch('/profile/me', { bio }),
  certifications: () => d<Certification[]>(api.get('/trainer/certifications')),
  addCertification: (body: { name: string; issued_by: string; issue_year?: number; certificate_url?: string }) => api.post('/trainer/certifications', body),
  deleteCertification: (id: string) => api.delete(`/trainer/certifications/${id}`),
  gallery: () => d<GalleryImage[]>(api.get('/trainer/gallery')),
  addGallery: (image_url: string) => api.post('/trainer/gallery', { image_url }),
  deleteGallery: (id: string) => api.delete(`/trainer/gallery/${id}`),
  invitations: () => d<Invitation[]>(api.get('/trainer/gym-invitations')),
  respondInvitation: (id: string, accept: boolean) => api.post(`/trainer/gym-invitations/${id}/respond`, { accept }),
};

export const inr = (n?: number | null) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayLabel = (iso?: string | null) =>
  iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
export const time12 = (hhmm?: string | null) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
