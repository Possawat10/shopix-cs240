import type {
  AuthLoginResponse,
  AuthUserProfile,
  LoginCredentials,
  RegisterInput,
} from '../types/auth';
import { ApiError } from './productsApi';

const AUTH_BASE_URL = 'https://dummyjson.com/auth';
const USERS_BASE_URL = 'https://dummyjson.com/users';
const AUTH_TIMEOUT_MS = 15_000;

export async function hashPassword(rawPassword: string): Promise<string> {
  const salted = `shopix-cs240::${rawPassword}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback when running outside Secure Context
  let hash = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export async function registerUserApi(
  input: RegisterInput
): Promise<{ id: number }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

  try {
    const response = await fetch(`${USERS_BASE_URL}/add`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        username: input.username.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        `ไม่สามารถสมัครสมาชิกได้ในขณะนี้ (HTTP ${response.status})`,
        response.status
      );
    }

    const data: unknown = await response.json();
    const record =
      data !== null && typeof data === 'object'
        ? (data as Record<string, unknown>)
        : {};
    const apiId =
      typeof record.id === 'number' && Number.isInteger(record.id) && record.id > 0
        ? record.id
        : Math.floor(1000 + Math.random() * 9000);
    return { id: apiId };
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (controller.signal.aborted) {
      throw new ApiError('การเชื่อมต่อหมดเวลา กรุณาลองใหม่อีกครั้ง', undefined, true);
    }
    throw new ApiError(
      'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์สมัครสมาชิกได้ กรุณาตรวจสอบอินเทอร์เน็ต',
      undefined,
      true
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function loginUser(
  credentials: LoginCredentials
): Promise<AuthLoginResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

  try {
    const response = await fetch(`${AUTH_BASE_URL}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        username: credentials.username.trim(),
        password: credentials.password,
        expiresInMins: 120,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 400 || response.status === 401) {
        throw new ApiError(
          'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบหรือสมัครสมาชิกใหม่',
          response.status
        );
      }
      throw new ApiError(
        `ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ (HTTP ${response.status})`,
        response.status
      );
    }

    const data: unknown = await response.json();
    if (data === null || typeof data !== 'object') {
      throw new ApiError('รูปแบบข้อมูลการเข้าสู่ระบบไม่ถูกต้อง');
    }
    return {
      ...(data as AuthLoginResponse),
      source: 'dummyjson',
    };
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (controller.signal.aborted) {
      throw new ApiError('การเชื่อมต่อหมดเวลา กรุณาลองใหม่อีกครั้ง', undefined, true);
    }
    throw new ApiError(
      'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เข้าสู่ระบบได้ กรุณาตรวจสอบอินเทอร์เน็ต',
      undefined,
      true
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchCurrentUser(
  accessToken: string,
  signal?: AbortSignal
): Promise<AuthUserProfile> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const response = await fetch(`${AUTH_BASE_URL}/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ApiError('เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่', response.status);
      }
      throw new ApiError(
        `โหลดข้อมูลบัญชีไม่สำเร็จ (HTTP ${response.status})`,
        response.status
      );
    }

    const data: unknown = await response.json();
    if (data === null || typeof data !== 'object') {
      throw new ApiError('ข้อมูลบัญชีจาก API ไม่ถูกต้อง');
    }
    return data as AuthUserProfile;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (signal?.aborted) {
      throw error;
    }
    throw new ApiError(
      'ไม่สามารถโหลดข้อมูลบัญชีผู้ใช้ได้ กรุณาลองใหม่',
      undefined,
      true
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
