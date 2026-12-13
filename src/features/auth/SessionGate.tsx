import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowRight, ShieldCheck, Grid2X2, LockKeyhole, RefreshCw } from 'lucide-react';
import { ClientResponseError } from 'pocketbase';
import { errorMessage, pb, repositoryFor } from '../../lib/api';
import type { PortalRepository, Snapshot } from '../../lib/api';
import { PasswordField } from './PasswordField';
type Ready = { initial: Snapshot; repository: PortalRepository; email: string; userId: string };
export function SessionGate({
  children,
}: {
  children: (ready: Ready & { onLogout: () => void }) => ReactNode;
}) {
  const [mode, setMode] = useState<'loading' | 'setup' | 'login' | 'error' | 'ready'>('loading');
  const [ready, setReady] = useState<Ready | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  async function boot() {
    const id = ++generation.current;
    setMode('loading');
    setError('');
    try {
      const { needsSetup } = await pb.send<{ needsSetup: boolean }>('/api/nook/setup', {
        method: 'GET',
      });
      if (id !== generation.current) return;
      if (!pb.authStore.isValid) {
        setMode(needsSetup ? 'setup' : 'login');
        return;
      }
      try {
        await pb.collection('nook_users').authRefresh();
      } catch (e) {
        if (e instanceof ClientResponseError && [401, 403].includes(e.status)) {
          pb.authStore.clear();
          setMode('login');
          return;
        }
        throw e;
      }
      if (id !== generation.current) return;
      const user = pb.authStore.record!;
      const repository = repositoryFor(user.id);
      const initial = await repository.load();
      if (id !== generation.current) return;
      if (!pb.authStore.isValid || pb.authStore.record?.id !== user.id) {
        await boot();
        return;
      }
      setReady({ userId: user.id, email: user.email, repository, initial });
      setMode('ready');
    } catch (e) {
      if (id === generation.current) {
        setError(errorMessage(e));
        setMode('error');
      }
    }
  }
  useEffect(() => {
    void boot();
    return () => {
      generation.current++;
    };
  }, []);
  useEffect(
    () =>
      pb.authStore.onChange((_token, record) => {
        if (ready && record?.id !== ready.userId) {
          setReady(null);
          void boot();
        }
      }),
    [ready],
  );
  function logout() {
    generation.current++;
    setReady(null);
    pb.authStore.clear();
    setMode('login');
    setError('');
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const email = String(f.get('email')).trim();
    const password = String(f.get('password'));
    setBusy(true);
    setError('');
    try {
      if (mode === 'setup') {
        if (password !== f.get('passwordConfirm')) {
          setError('Mật khẩu xác nhận chưa khớp.');
          return;
        }
        await pb.send('/api/nook/setup', {
          method: 'POST',
          body: {
            email,
            password,
            passwordConfirm: f.get('passwordConfirm'),
            name: String(f.get('name')).trim(),
          },
        });
        // The account now exists even if the following login request fails.
        setMode('login');
      }
      await pb.collection('nook_users').authWithPassword(email, password);
      await boot();
    } catch (e) {
      setError(
        e instanceof ClientResponseError && e.status === 400
          ? mode === 'setup'
            ? 'Chưa tạo được tài khoản. Kiểm tra email và thông tin đã nhập.'
            : 'Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.'
          : errorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }
  if (mode === 'ready' && ready) return children({ ...ready, onLogout: logout });
  return (
    <main className="auth-shell">
      <section className="auth-intro">
        <a href="#home" className="brand">
          <span className="brand-mark">
            <Grid2X2 size={23} aria-hidden="true" />
          </span>
          nook<span className="brand-dot">.</span>
        </a>
        <p className="eyebrow">KHÔNG GIAN CỦA RIÊNG BẠN</p>
        <p className="auth-tagline">
          Mọi điều bạn quan tâm.
          <br />
          Luôn ở cùng một nơi.
        </p>
        <p>Các ứng dụng và những điều bạn quan tâm, gọn trong một không gian riêng.</p>
        <span className="auth-db">
          <ShieldCheck size={18} aria-hidden="true" />
          Tiếp tục sử dụng trên mọi thiết bị.
        </span>
      </section>
      <section className="auth-card">
        {mode === 'loading' ? (
          <div role="status">
            <RefreshCw size={26} aria-hidden="true" />
            <h1>Đang mở không gian…</h1>
            <p>Đang tải dữ liệu của bạn.</p>
          </div>
        ) : mode === 'error' ? (
          <>
            <h1>Chưa mở được không gian</h1>
            <p role="alert" className="error-text">
              {error}
            </p>
            <button className="button primary" onClick={() => void boot()}>
              Thử kết nối lại
            </button>
            {pb.authStore.isValid && (
              <button className="text-button" onClick={logout}>
                Đăng nhập tài khoản khác
              </button>
            )}
          </>
        ) : (
          <>
            <span className="auth-lock">
              <LockKeyhole size={23} aria-hidden="true" />
            </span>
            <h1>{mode === 'setup' ? 'Tạo không gian của bạn' : 'Chào mừng bạn trở lại'}</h1>
            <p>
              {mode === 'setup'
                ? 'Tạo tài khoản chủ đầu tiên. Sau bước này, portal sẽ đóng đăng ký công khai.'
                : 'Đăng nhập để tiếp tục với không gian của bạn.'}
            </p>
            <form onSubmit={submit} aria-busy={busy}>
              {mode === 'setup' && (
                <label>
                  Tên hiển thị
                  <input
                    name="name"
                    required
                    maxLength={40}
                    autoComplete="nickname"
                    placeholder="Bạn muốn Nook gọi mình là gì?"
                  />
                </label>
              )}
              <label>
                Email
                <input name="email" type="email" required autoComplete="username" maxLength={254} />
              </label>
              <PasswordField
                label="Mật khẩu"
                name="password"
                minLength={mode === 'setup' ? 12 : 1}
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                describedBy={mode === 'setup' ? 'password-help' : undefined}
                disabled={busy}
              />
              {mode === 'setup' && (
                <>
                  <p className="field-help" id="password-help">
                    Dùng từ 12 đến 128 ký tự.
                  </p>
                  <PasswordField
                    label="Xác nhận mật khẩu"
                    name="passwordConfirm"
                    minLength={12}
                    autoComplete="new-password"
                    disabled={busy}
                  />
                </>
              )}
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
              <button className="button primary" disabled={busy}>
                {busy
                  ? 'Đang kết nối…'
                  : mode === 'setup'
                    ? 'Tạo tài khoản & bắt đầu'
                    : 'Đăng nhập'}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
            <p className="auth-note">
              {mode === 'login'
                ? 'Dữ liệu của bạn được bảo vệ theo tài khoản.'
                : 'Bạn có thể đăng nhập trên các thiết bị khác bằng tài khoản này.'}
            </p>
          </>
        )}
      </section>
    </main>
  );
}
