export type AuthSource = 'local' | 'dummyjson';

export interface AuthSession {
  userId: number;
  accessToken: string;
  source: AuthSource;
  username?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  phone: string;
  address: string;
}

export interface RegisteredAccount {
  id: number;
  username: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
}

export interface AuthLoginResponse {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  image: string;
  accessToken: string;
  refreshToken: string;
  source?: AuthSource;
}

export interface UserAddress {
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface AuthUserProfile {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  image: string;
  phone: string;
  address: UserAddress;
}
