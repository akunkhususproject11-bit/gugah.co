'use client';

import { useEffect, useState, type FormEvent } from 'react';

type Setup2FA = { qr: string; secret: string };

/** Login CMS: email + kata sandi, lalu kode 2FA (wajib untuk Master Admin & Editor). */
export function LoginForm() {
  const [step, setStep] = useState<'login' | 'totp'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<Setup2FA | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(true);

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
    setError(map[code] ?? 'Login Google gagal. Coba lagi.');
  }, []);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Gagal masuk.');
        return;
      }
      if (data.need2fa) {
        setSetup(data.setup ? { qr: data.qr, secret: data.secret } : null);
        setStep('totp');
        return;
      }
      window.location.href = data.redirect || '/admin';
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Kode 2FA salah.');
        return;
      }
      window.location.href = data.redirect || '/admin';
    } catch {
      setError('Koneksi gagal. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-login al-login">
      <div className="al-bg" aria-hidden="true">
        <div className="al-photo" />
        <svg className="al-wave-top" viewBox="0 0 900 190" preserveAspectRatio="none">
          <path fill="#d9f0e2" d="M120 0H900V150C740 184 570 168 440 126C310 84 210 34 120 0Z" />
          <path fill="#8fd453" d="M300 0H900V100C760 126 630 104 505 62C440 40 367 18 300 0Z" />
          <path fill="#0e7a3c" d="M470 0H900V58C795 80 690 58 606 27C560 11 516 4 470 0Z" />
        </svg>
        <span className="al-dots al-dots-tl" />
        <img className="al-wayang" src="/images/login-wayang.jpg" alt="" />
        <svg className="al-wave-bottom" viewBox="0 0 1440 140" preserveAspectRatio="none">
          <path fill="#bfe8c8" d="M0 60C220 20 420 35 620 65C840 98 1030 110 1230 70C1320 52 1380 30 1440 14V140H0Z" />
          <path fill="#3fae55" d="M0 92C240 58 430 70 650 98C880 128 1090 130 1290 90C1360 76 1400 60 1440 48V140H0Z" />
          <path fill="#0c6e35" d="M0 118C260 88 470 100 690 120C920 140 1130 138 1440 92V140H0Z" />
        </svg>
        <span className="al-dots al-dots-br" />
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
            ×
          </button>
        </div>
      )}

      <div className="al-wrap">
        <div className="al-brand">
          <div className="al-brand-row">
            <svg className="al-mark" viewBox="0 0 100 88" aria-hidden="true">
              <path fill="#128a45" d="M46 38C48 18 64 6 90 4C80 24 66 38 46 38Z" />
              <path fill="#45bf3a" d="M8 50C22 32 42 28 58 36C44 52 28 56 8 50Z" />
              <path fill="#8fd94a" d="M18 72C26 56 40 49 56 52C46 68 34 75 18 72Z" />
            </svg>
            <div>
              <h1 className="al-brand-name">
                GUGAH<span>.CMS</span>
              </h1>
              <p className="al-brand-sub">Purwakarta Lebih Digital</p>
            </div>
          </div>
          <p className="al-slogan">Berkarya · Berinovasi · Melayani</p>
        </div>

        <div className="adm-login-card al-card">
          <div className="al-card-head">
            <div className="al-card-title">
              GUGAH<span>.CMS</span>
            </div>
            <span className="al-card-bar" />
          </div>

          {error && <div className="adm-msg err">{error}</div>}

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
              <p className="al-note">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#12954a" d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
                  <path fill="#fff" d="m10.7 15.4-3-3 1.4-1.4 1.6 1.6 3.8-3.8 1.4 1.4-5.2 5.2Z" />
                </svg>
                <span>Master Admin, Editor, dan Penulis wajib memakai kode 2FA (aplikasi authenticator).</span>
              </p>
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
                    setError('');
                  }}
                >
                  ← Kembali
                </a>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
