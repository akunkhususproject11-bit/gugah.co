'use client';

import { useEffect, useState, type FormEvent } from 'react';

type Setup2FA = { qr: string; secret: string };
type Popup = { type: 'ok' | 'err'; title: string; message: string };

/** Login CMS: email + kata sandi, lalu kode 2FA (wajib untuk Master Admin & Editor). */
export function LoginForm() {
  const [step, setStep] = useState<'login' | 'totp'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<Setup2FA | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(true);

  const showErr = (title: string, message: string) => setPopup({ type: 'err', title, message });
  // Tampilkan pop up berhasil, lalu arahkan ke dasbor setelah animasi garis selesai.
  const goSuccess = (redirect?: string) => {
    setPopup({ type: 'ok', title: 'Berhasil masuk', message: 'Anda akan diarahkan ke dasbor CMS.' });
    window.setTimeout(() => {
      window.location.href = redirect || '/admin';
    }, 1300);
  };

  // Pesan error dari login Google (dikembalikan lewat ?error=...).
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('error');
    if (!code) return;
    const map: Record<string, string> = {
      'google-config': 'Login Google belum dikonfigurasi. Hubungi admin.',
      'google-state': 'Sesi login Google kedaluwarsa. Coba lagi.',
      'google-token': 'Gagal memverifikasi akun Google. Coba lagi.',
      'google-email': 'Email Google tidak valid atau belum terverifikasi.',
      'google-akun': 'Email Google ini tidak terdaftar sebagai kontributor aktif.',
      'google-peran': 'Login Google hanya untuk akun kontributor. Penulis, admin, dan editor tetap memakai kata sandi.',
    };
    setPopup({ type: 'err', title: 'Login Google gagal', message: map[code] ?? 'Login Google gagal. Coba lagi.' });
  }, []);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setPopup(null);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showErr('Gagal masuk', data.error || 'Email atau kata sandi salah. Coba lagi.');
        return;
      }
      if (data.need2fa) {
        setSetup(data.setup ? { qr: data.qr, secret: data.secret } : null);
        setStep('totp');
        return;
      }
      goSuccess(data.redirect);
    } catch {
      showErr('Koneksi gagal', 'Tidak dapat menghubungi server. Periksa koneksi Anda, lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setPopup(null);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showErr('Verifikasi gagal', data.error || 'Kode 2FA salah. Coba lagi.');
        return;
      }
      goSuccess(data.redirect);
    } catch {
      showErr('Koneksi gagal', 'Tidak dapat menghubungi server. Periksa koneksi Anda, lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-login al-login">
      <div className="al-bg" aria-hidden="true">
        <picture className="al-bg-photo">
          <source media="(max-width: 640px)" srcSet="/images/login-bg-900.webp" type="image/webp" />
          <source srcSet="/images/login-bg.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/login-bg.jpg" alt="" fetchPriority="high" />
        </picture>
        {['l1', 'l2', 'l3', 'l4', 'l5', 'l6'].map((k) => (
          <span key={k} className={`al-leaf ${k}`}>
            <svg viewBox="0 0 40 40">
              <path d="M35 4C18 4 8 12 5 26c-.3 2-.2 4 .4 6 1.6-9 6.8-15 16.6-19-6.4 5-10.4 11-12 20 12 1 25-7 25-29Z" />
            </svg>
          </span>
        ))}
      </div>

      {toast && (
        <div className="al-toast" role="status">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M3 10v4a1 1 0 0 0 1 1h2.2l3 4H11v-5h1.2l6.8 3V6l-6.8 3H4a1 1 0 0 0-1 1zm14-5.6v15.2l1.8.8V3.6L17 4.4z"
            />
          </svg>
          <span>Portal berita — ruang kerja redaksi!</span>
          <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setToast(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      )}

      <div className="al-wrap">
        <div className="adm-login-card al-card">
          <div className="al-card-head">
            <div className="al-card-brand">
              <svg className="al-mark" viewBox="0 0 100 88" aria-hidden="true">
                <path fill="#128a45" d="M46 38C48 18 64 6 90 4C80 24 66 38 46 38Z" />
                <path fill="#45bf3a" d="M8 50C22 32 42 28 58 36C44 52 28 56 8 50Z" />
                <path fill="#8fd94a" d="M18 72C26 56 40 49 56 52C46 68 34 75 18 72Z" />
              </svg>
              <div>
                <h1 className="al-card-title">
                  GUGAH<span>.CMS</span>
                </h1>
                <p className="al-card-sub">Purwakarta Lebih Digital</p>
              </div>
            </div>
            <p className="al-slogan">Berkarya · Berinovasi · Melayani</p>
          </div>

          {step === 'login' && (
            <form onSubmit={login} className="al-form">
              <a className="al-google" href="/api/admin/auth/google">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
                  <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4.1-3.1z" />
                  <path fill="#EA4335" d="M12 4.7c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.2 6.6l4.1 3.1c.9-2.9 3.6-5 6.7-5z" />
                </svg>
                Masuk dengan Google (Kontributor)
              </a>
              <div className="al-divider">
                <span>atau email &amp; kata sandi</span>
              </div>
              <div className="al-input-wrap">
                <label className="al-input-icon" htmlFor="login-email" aria-label="Email">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="Email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="al-input-wrap">
                <label className="al-input-icon" htmlFor="login-password" aria-label="Kata sandi">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17 9V7A5 5 0 0 0 7 9v2H5.6A1.6 1.6 0 0 0 4 12.6v6.8A1.6 1.6 0 0 0 5.6 21h12.8a1.6 1.6 0 0 0 1.6-1.6v-6.8A1.6 1.6 0 0 0 18.4 11H17V9Zm-8 0V7a3 3 0 0 1 6 0v2H9Z" />
                  </svg>
                </label>
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Kata sandi"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="al-eye"
                  aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  onClick={() => setShowPw((v) => !v)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="2.6" />
                    {!showPw && <path d="M4 4l16 16" />}
                  </svg>
                </button>
              </div>
              <button className="al-submit" type="submit" disabled={busy}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
                  <path d="m10 8 4 4-4 4" />
                  <path d="M14 12H3" />
                </svg>
                {busy ? 'Memproses…' : 'Masuk'}
              </button>
            </form>
          )}

          {step === 'totp' && (
            <form onSubmit={verify} className="al-form">
              {setup ? (
                <>
                  <p className="al-hint">
                    Akun Anda wajib 2FA. Pindai kode QR di bawah dengan aplikasi authenticator (Google
                    Authenticator, Authy, dsb.), lalu masukkan 6 digit kode yang muncul.
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="al-qr" src={setup.qr} alt="Kode QR 2FA" width={220} height={220} />
                  <code className="al-secret">{setup.secret}</code>
                  <p className="al-hint">Jika tidak bisa memindai QR, masukkan kode rahasia di atas secara manual.</p>
                </>
              ) : (
                <p className="al-hint">Masukkan 6 digit kode dari aplikasi authenticator Anda.</p>
              )}
              <div className="al-input-wrap">
                <label className="al-input-icon" htmlFor="login-code" aria-label="Kode 2FA">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#12954a" d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
                    <path fill="#fff" d="m10.7 15.4-3-3 1.4-1.4 1.6 1.6 3.8-3.8 1.4 1.4-5.2 5.2Z" />
                  </svg>
                </label>
                <input
                  id="login-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Kode 2FA (6 digit)"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  autoFocus
                />
              </div>
              <button className="al-submit" type="submit" disabled={busy || code.length !== 6}>
                {busy ? 'Memverifikasi…' : 'Verifikasi & Masuk'}
              </button>
              <p className="al-back">
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setStep('login');
                    setCode('');
                    setPopup(null);
                  }}
                >
                  ← Kembali
                </a>
              </p>
            </form>
          )}
        </div>
      </div>

      {popup && (
        <div
          className="al-pop-scrim"
          onClick={(e) => {
            if (e.target === e.currentTarget && popup.type === 'err') setPopup(null);
          }}
        >
          <div className={`al-pop ${popup.type}`} role="alertdialog" aria-modal="true" aria-live="assertive">
            <span className="al-pop-ico" aria-hidden="true">
              {popup.type === 'ok' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.6 4.6L19 7.5" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 7.5v6" />
                  <circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none" />
                  <path d="M10.3 3.9 2.6 17.2A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                </svg>
              )}
            </span>
            <b className="al-pop-title">{popup.title}</b>
            <p className="al-pop-msg">{popup.message}</p>
            {popup.type === 'err' ? (
              <button type="button" className="al-pop-btn" onClick={() => setPopup(null)} autoFocus>
                Coba lagi
              </button>
            ) : (
              <div className="al-pop-bar" aria-hidden="true">
                <i />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
