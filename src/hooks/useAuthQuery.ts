import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchCurrentUser,
  hashPassword,
  loginUser,
  registerUserApi,
} from '../api/authApi';
import { ApiError } from '../api/productsApi';
import { useShopStore } from '../store/useShopStore';
import type {
  AuthLoginResponse,
  AuthUserProfile,
  LoginCredentials,
  RegisteredAccount,
  RegisterInput,
} from '../types/auth';

export const authKeys = {
  all: ['auth'] as const,
  me: (token: string | null, source: string | null) =>
    [...authKeys.all, 'me', source, token] as const,
};

function toProfileFromLocal(account: RegisteredAccount): AuthUserProfile {
  return {
    id: account.id,
    username: account.username,
    email: account.email,
    firstName: account.firstName,
    lastName: account.lastName,
    gender: '',
    image: '',
    phone: account.phone,
    address: {
      address: account.address,
      city: '',
      state: '',
      postalCode: '',
      country: 'Thailand',
    },
  };
}

export function useCurrentUserQuery() {
  const authSession = useShopStore((state) => state.authSession);
  const registeredAccounts = useShopStore((state) => state.registeredAccounts);

  const accessToken = authSession?.accessToken ?? null;
  const source = authSession?.source ?? null;

  return useQuery<AuthUserProfile, Error>({
    queryKey: authKeys.me(accessToken, source),
    queryFn: async ({ signal }) => {
      if (!authSession) {
        throw new Error('ยังไม่ได้เข้าสู่ระบบ');
      }
      if (authSession.source === 'local') {
        const matched = registeredAccounts.find(
          (acc) =>
            acc.id === authSession.userId ||
            (authSession.username &&
              acc.username.toLowerCase() === authSession.username.toLowerCase())
        );
        if (!matched) {
          throw new ApiError('ไม่พบข้อมูลบัญชีในเครื่อง กรุณาเข้าสู่ระบบใหม่', 401);
        }
        return toProfileFromLocal(matched);
      }
      return fetchCurrentUser(authSession.accessToken, signal);
    },
    enabled: Boolean(accessToken),
    staleTime: 1000 * 60 * 10,
    retry: false,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const setAuthSession = useShopStore((state) => state.setAuthSession);
  const showToast = useShopStore((state) => state.showToast);

  return useMutation<AuthLoginResponse, Error, LoginCredentials>({
    mutationFn: async (credentials) => {
      const normalizedUser = credentials.username.trim().toLowerCase();
      const localAccounts = useShopStore.getState().registeredAccounts;
      const localMatch = localAccounts.find(
        (acc) => acc.username.toLowerCase() === normalizedUser
      );

      if (localMatch) {
        const candidateHash = await hashPassword(credentials.password);
        if (candidateHash !== localMatch.passwordHash) {
          throw new ApiError('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง', 401);
        }
        return {
          id: localMatch.id,
          username: localMatch.username,
          email: localMatch.email,
          firstName: localMatch.firstName,
          lastName: localMatch.lastName,
          gender: '',
          image: '',
          accessToken: `local_${localMatch.id}_${Date.now()}`,
          refreshToken: '',
          source: 'local',
        };
      }

      return loginUser(credentials);
    },
    onSuccess: (data) => {
      setAuthSession({
        userId: data.id,
        accessToken: data.accessToken,
        source: data.source ?? 'dummyjson',
        username: data.username,
      });
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
      const displayName = [data.firstName, data.lastName]
        .filter(Boolean)
        .join(' ');
      showToast(`ยินดีต้อนรับ ${displayName || data.username}`, 'success');
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const addRegisteredAccount = useShopStore(
    (state) => state.addRegisteredAccount
  );
  const setAuthSession = useShopStore((state) => state.setAuthSession);
  const showToast = useShopStore((state) => state.showToast);

  return useMutation<RegisteredAccount, Error, RegisterInput>({
    mutationFn: async (input) => {
      const cleanUsername = input.username.trim();
      const existing = useShopStore
        .getState()
        .registeredAccounts.some(
          (acc) => acc.username.toLowerCase() === cleanUsername.toLowerCase()
        );
      if (existing) {
        throw new ApiError(
          `ชื่อผู้ใช้ "${cleanUsername}" ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น`,
          409
        );
      }

      const [apiCreated, passwordHash] = await Promise.all([
        registerUserApi(input),
        hashPassword(input.password),
      ]);

      // Guarantee unique local ID across multiple self-registered accounts
      const usedIds = new Set(
        useShopStore.getState().registeredAccounts.map((a) => a.id)
      );
      let uniqueId = apiCreated.id;
      while (usedIds.has(uniqueId)) {
        uniqueId += 1;
      }

      const account: RegisteredAccount = {
        id: uniqueId,
        username: cleanUsername,
        passwordHash,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        createdAt: new Date().toISOString(),
      };
      return account;
    },
    onSuccess: (account) => {
      addRegisteredAccount(account);
      setAuthSession({
        userId: account.id,
        accessToken: `local_${account.id}_${Date.now()}`,
        source: 'local',
        username: account.username,
      });
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
      showToast(`สมัครสมาชิกสำเร็จ! ยินดีต้อนรับ ${account.firstName}`, 'success');
    },
  });
}
