import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  Mail,
  User,
  Phone,
  BadgeCheck,
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Pause,
  Play,
  Sun,
  Moon,
} from 'lucide-react';
import { authService, careerService } from '../api';
import prestalabStackedLogo from '../assets/brand/prestalab-stacked-color.svg';
import prestalabStackedLogoWhite from '../assets/brand/prestalab-stacked-white.svg';

const DEMO_ENABLED = import.meta.env.VITE_ENABLE_DEMO === 'true';

const FALLBACK_CAREERS = [
  { id: 1, slug: 'software', name: 'Ingeniería de Software', short_name: 'Software', code: 'ISW' },
  { id: 2, slug: 'electronica', name: 'Ingeniería Electrónica', short_name: 'Electrónica', code: 'IEL' },
  { id: 3, slug: 'quimica', name: 'Química y Biotecnología', short_name: 'Química', code: 'QBT' },
  { id: 4, slug: 'medicina', name: 'Medicina y Biología', short_name: 'Medicina', code: 'MED' },
  { id: 5, slug: 'audiovisual', name: 'Producción Audiovisual y Diseño', short_name: 'Audiovisual', code: 'PAD' },
];

export default function AuthModal({ onLoginSuccess, isDark = false, toggleTheme }) {
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [careers, setCareers] = useState(FALLBACK_CAREERS);
  const [demoCareerSlug, setDemoCareerSlug] = useState('software');
  const [isVideoPaused, setIsVideoPaused] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  const videoRef = useRef(null);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    student_id_number: '',
    phone: '',
    career_id: 1,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    careerService
      .getAll()
      .then((list) => {
        if (cancelled || !Array.isArray(list) || list.length === 0) return;
        setCareers(list);
        setFormData((prev) => ({
          ...prev,
          career_id: list.some((c) => c.id === Number(prev.career_id)) ? prev.career_id : list[0].id,
        }));
        setDemoCareerSlug((prev) =>
          list.some((c) => c.slug === prev) ? prev : list[0].slug
        );
      })
      .catch(() => {
        // Keep fallback career list if server is waking up
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isVideoPaused) {
      video.pause();
    } else {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay interruption in headless/restricted environments
        });
      }
    }
  }, [isVideoPaused]);

  const handleToggleVideo = () => {
    setIsVideoPaused((prev) => !prev);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        await authService.register({
          ...formData,
          career_id: Number(formData.career_id),
        });
      }
      const loginRes = await authService.login(formData.email, formData.password);
      onLoginSuccess(loginRes);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'No pudimos iniciar sesión. Verifica tus datos e intenta de nuevo.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (role) => {
    setError('');
    setLoading(true);

    try {
      const loginRes = await authService.demoLogin(role, demoCareerSlug);
      onLoginSuccess(loginRes);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'No se pudo conectar con la cuenta de demostración. Verifica que el servidor esté activo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#07090d] flex flex-col items-center justify-center px-4 py-12 overflow-hidden">
      {/* Dark Laboratory Video Background */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <video
          ref={videoRef}
          src="/media/lab-bg.mp4"
          poster="/media/lab-bg-poster.jpg"
          autoPlay={!isVideoPaused}
          muted
          loop
          playsInline
          aria-hidden="true"
          className="w-full h-full object-cover scale-[1.02] opacity-80"
        />
        <div
          className={`absolute inset-0 transition-colors duration-300 backdrop-blur-[2px] ${
            isDark
              ? 'bg-gradient-to-b from-[#06070a]/82 via-[#06070a]/74 to-[#06070a]/90'
              : 'bg-gradient-to-b from-[#07090d]/72 via-[#07090d]/62 to-[#07090d]/82'
          }`}
        />
      </div>

      {/* Top-Right Ambient Controls: Video Play/Pause & Theme Toggle */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleVideo}
          aria-label={isVideoPaused ? 'Reproducir video de fondo' : 'Pausar video de fondo'}
          aria-pressed={isVideoPaused}
          title={isVideoPaused ? 'Reproducir video de fondo' : 'Pausar video de fondo'}
          className="h-10 px-3 rounded-[10px] bg-black/45 hover:bg-black/65 text-white/90 border border-white/15 backdrop-blur-md inline-flex items-center gap-1.5 text-[12px] font-medium pressable"
        >
          {isVideoPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isVideoPaused ? 'Reproducir' : 'Pausar fondo'}</span>
        </button>

        {toggleTheme && (
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="w-10 h-10 rounded-[10px] bg-black/45 hover:bg-black/65 text-white/90 border border-white/15 backdrop-blur-md inline-flex items-center justify-center pressable"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Elevated Sign-In / Register Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
        className="relative z-10 w-full max-w-[420px] rounded-[20px] p-7 sm:p-8 shadow-2xl border backdrop-blur-2xl bg-white/94 border-white/40 text-[#1d1d1f] dark:bg-[#16171a]/90 dark:border-white/[0.12] dark:text-[#f5f5f7] transition-colors duration-200"
      >
        {/* Header */}
        <div className="text-center mb-6">
          <img
            src={isDark ? prestalabStackedLogoWhite : prestalabStackedLogo}
            alt="PrestaLab"
            className="h-24 w-auto mx-auto select-none"
          />
          <h1 className="sr-only">PrestaLab</h1>
          <p className="text-[13px] text-[#6e6e73] dark:text-[#a1a1a6] mt-2">
            Préstamos de laboratorio
          </p>

          {/* Segmented Mode Control */}
          <div
            role="tablist"
            aria-label="Modo de acceso"
            className="mt-5 p-1 bg-black/[0.06] dark:bg-white/[0.08] rounded-[11px] grid grid-cols-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              onClick={() => {
                setIsRegister(false);
                setError('');
              }}
              className={`relative py-2 text-[13px] font-medium rounded-[8px] pressable ${
                !isRegister
                  ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                  : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
              }`}
            >
              {!isRegister && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                  className="absolute inset-0 bg-white dark:bg-[#2c2e35] rounded-[8px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                />
              )}
              <span className="relative z-10">Iniciar sesión</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              onClick={() => {
                setIsRegister(true);
                setError('');
              }}
              className={`relative py-2 text-[13px] font-medium rounded-[8px] pressable ${
                isRegister
                  ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                  : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
              }`}
            >
              {isRegister && (
                <motion.span
                  layoutId="auth-mode-pill"
                  transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                  className="absolute inset-0 bg-white dark:bg-[#2c2e35] rounded-[8px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                />
              )}
              <span className="relative z-10">Crear cuenta</span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="auth-error"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              role="alert"
              className="mb-5 p-3.5 rounded-[12px] bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 dark:border-[#ff453a]/30 flex items-start gap-2.5 text-[#d70015] dark:text-[#ff6961] text-[12px] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isRegister && (
            <>
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
                >
                  Nombre completo
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3" />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    placeholder="Sofía Hernández"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className="w-full h-10 pl-10 pr-3.5 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-career"
                  className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
                >
                  Carrera asignada
                </label>
                <div className="relative">
                  <GraduationCap className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3 pointer-events-none" />
                  <select
                    id="auth-career"
                    required
                    value={formData.career_id}
                    onChange={(e) =>
                      setFormData({ ...formData, career_id: Number(e.target.value) })
                    }
                    className="w-full h-10 pl-10 pr-3.5 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] transition-colors"
                  >
                    {careers.map((career) => (
                      <option key={career.id} value={career.id}>
                        {career.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-student-id"
                  className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
                >
                  Matrícula de estudiante
                </label>
                <div className="relative">
                  <BadgeCheck className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3" />
                  <input
                    id="auth-student-id"
                    type="text"
                    placeholder="A01734521"
                    value={formData.student_id_number}
                    onChange={(e) =>
                      setFormData({ ...formData, student_id_number: e.target.value })
                    }
                    className="w-full h-10 pl-10 pr-3.5 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] font-mono transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
                >
                  Teléfono de contacto
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3" />
                  <input
                    id="auth-phone"
                    type="tel"
                    placeholder="55 0000 0000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full h-10 pl-10 pr-3.5 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3" />
              <input
                id="auth-email"
                type="email"
                required
                placeholder="correo@lab.edu"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full h-10 pl-10 pr-3.5 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={isRegister ? 8 : undefined}
                maxLength={72}
                placeholder={isRegister ? 'Mínimo 8 caracteres' : '••••••••'}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full h-10 pl-10 pr-10 text-[14px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#1c1e22] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-2.5 top-2 p-1 text-[#86868b] dark:text-[#8e8e93] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] rounded-[6px] pressable"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 mt-2 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white font-medium text-[14px] rounded-[10px] pressable disabled:opacity-50"
          >
            {loading ? 'Procesando...' : isRegister ? 'Crear cuenta' : 'Continuar'}
          </button>
        </form>

        {/* Demo Quick Access */}
        {!isRegister && DEMO_ENABLED && (
          <div className="mt-6 pt-5 border-t border-black/[0.08] dark:border-white/[0.10] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="demo-career-select"
                className="text-[11px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]"
              >
                Demostración por carrera
              </label>
              <span className="text-[10.5px] font-mono text-[#6e6e73] dark:text-[#a1a1a6]">
                {careers.find((c) => c.slug === demoCareerSlug)?.code || 'ISW'}
              </span>
            </div>
            <div className="relative">
              <GraduationCap className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3 top-2.5 pointer-events-none" />
              <select
                id="demo-career-select"
                disabled={loading}
                value={demoCareerSlug}
                onChange={(e) => setDemoCareerSlug(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-[13px] font-medium bg-[#f2f2f7] dark:bg-[#23252a] rounded-[9px] border border-black/[0.06] dark:border-white/[0.10] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none text-[#1d1d1f] dark:text-[#f5f5f7] transition-colors"
              >
                {careers.map((career) => (
                  <option key={career.slug} value={career.slug}>
                    {career.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo('admin')}
                className="h-10 px-3 text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] rounded-[10px] pressable disabled:opacity-50"
              >
                Administrador
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo('student')}
                className="h-10 px-3 text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] rounded-[10px] pressable disabled:opacity-50"
              >
                Estudiante
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
