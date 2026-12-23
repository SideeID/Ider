import type {
  AdminUser, ApiErrorBody, ChangePasswordRequest, ErrorCode, IntentResponse, InviteRequest, LoginRequest,
  LoopRequest, LoopResponse, Me, ReturnRequest, ReturnResponse, RouteRequest, RouteResponse, SavedRoute,
  SaveRouteRequest, UpdateMeRequest,
} from '@ider/shared'

const FALLBACK = 'Koneksi bermasalah. Coba lagi ya.'

export class ApiError extends Error {
  code: ErrorCode | 'network'
  status: number
  constructor(code: ErrorCode | 'network', status: number, message: string) {
    super(message)
    this.code = code
    this.status = status
  }
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Ada yang error. Coba lagi ya.')

export async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new ApiError('network', 0, FALLBACK)
  }
  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => null)
  if (res.ok) return data as T
  const body = data as Partial<ApiErrorBody> | null
  throw new ApiError(body?.error ?? 'network', res.status, body?.message ?? FALLBACK)
}

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body })

export const api = {
  login: (b: LoginRequest) => post<Me>('/api/auth/login', b),
  logout: () => post<{ ok: true }>('/api/auth/logout'),
  me: () => request<Me>('/api/me'),
  changePassword: (b: ChangePasswordRequest) => post<Me>('/api/me/password', b),
  updateMe: (b: UpdateMeRequest) => request<Me>('/api/me', { method: 'PUT', body: b }),
  loop: (b: LoopRequest) => post<LoopResponse>('/api/loop', b),
  route: (b: RouteRequest) => post<RouteResponse>('/api/route', b),
  routeReturn: (b: ReturnRequest) => post<ReturnResponse>('/api/route/return', b),
  intent: (text: string) => post<IntentResponse>('/api/intent', { text }),
  listSaved: () => request<SavedRoute[]>('/api/saved'),
  saveRoute: (b: SaveRouteRequest) => post<SavedRoute>('/api/saved', b),
  deleteSaved: (id: number) => request<void>(`/api/saved/${id}`, { method: 'DELETE' }),
  adminUsers: () => request<AdminUser[]>('/api/admin/users'),
  invite: (b: InviteRequest) => post<AdminUser>('/api/admin/users', b),
  resetUser: (id: number, password: string) => post<AdminUser>(`/api/admin/users/${id}/reset`, { password }),
  setDisabled: (id: number, disabled: boolean) => post<AdminUser>(`/api/admin/users/${id}/disable`, { disabled }),
}
