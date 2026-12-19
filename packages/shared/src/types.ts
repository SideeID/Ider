export type LngLat = [lon: number, lat: number]
export type Bike = 'mtb' | 'road'
export type Preference = 'short' | 'trail_or_main' | 'easy'
export type ProfileKey = 'mtb-short' | 'mtb-trail' | 'mtb-easy' | 'road-short' | 'road-main' | 'road-easy'
export type RoadClass = 'main' | 'small' | 'unpaved' | 'other'
export type RouteKind = 'loop' | 'to_destination'
export type Role = 'admin' | 'user'

export interface RouteStats {
  distanceM: number
  ascentM: number
  durationMin: number
  mainRoadPct: number
  smallRoadPct: number
  unpavedPct: number
  overlapPct?: number
}

export interface RouteOption {
  id: string
  preference: Preference
  profile: ProfileKey
  coords: LngLat[]
  /** classes[i] = kelas ruas coords[i] → coords[i+1] */
  classes: RoadClass[]
  stats: RouteStats
  outOfTolerance?: boolean
}

export interface LoopRequest {
  start: LngLat
  distanceKm: number
  bike: Bike
  preference?: Preference
  randomize?: boolean
  excludeBearings?: number[]
}
export interface LoopResponse { options: RouteOption[]; partial: boolean }
export interface RouteRequest { from: LngLat; to: LngLat; bike: Bike; randomize?: boolean }
export interface RouteResponse { options: RouteOption[] }
export interface ReturnRequest { from: LngLat; to: LngLat; bike: Bike; profile: ProfileKey; outbound: LngLat[] }
export interface ReturnResponse { option: RouteOption }

export interface Intent {
  mode: RouteKind
  distanceKm?: number
  bike?: Bike
  preference?: Preference
  avoidClimbs?: boolean
  destinationQuery?: string
  note?: string
}
export interface IntentRequest { text: string }
export interface IntentResponse { intent: Intent; remaining: number }

export interface Me { id: number; username: string; role: Role; bikeDefault: Bike; mustChangePassword: boolean }
export interface LoginRequest { username: string; password: string }
export interface ChangePasswordRequest { oldPassword: string; newPassword: string }
export interface UpdateMeRequest { bikeDefault: Bike }

export interface SavedRoute { id: number; name: string; kind: RouteKind; bike: Bike; option: RouteOption; createdAt: string }
export interface SaveRouteRequest { name: string; kind: RouteKind; bike: Bike; option: RouteOption }

export interface AdminUser {
  id: number
  username: string
  role: Role
  disabled: boolean
  mustChangePassword: boolean
  createdAt: string
}
export interface InviteRequest { username: string; password: string }
export interface ResetRequest { password: string }
export interface DisableRequest { disabled: boolean }

export type ErrorCode =
  | 'unauthorized' | 'forbidden' | 'must_change_password' | 'invalid_input' | 'out_of_region'
  | 'rate_limited' | 'quota_exceeded' | 'no_route' | 'routing_unavailable' | 'not_found'
  | 'conflict' | 'ai_unavailable' | 'ai_unclear' | 'internal'
export interface ApiErrorBody { error: ErrorCode; message: string }
