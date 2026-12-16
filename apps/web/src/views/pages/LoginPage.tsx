import {
  BarChartOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  LockOutlined,
  MailOutlined,
  NotificationOutlined,
  SafetyCertificateOutlined,
  WarningFilled,
} from '@ant-design/icons';
import { Alert, Button, Form, Input } from 'antd';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { BRAND } from '../brand';
import { ThemeToggle } from '../theme-mode';

/** Tela inicial: a coordenação cai no Painel; quem só tem as próprias entregas, em Minhas entregas. */
const homeFor = (permissions: string[]) => (permissions.includes('deliveries.view_all') ? '/painel' : '/');

/** Saudação pela hora de Manaus. */
function greeting() {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Manaus' }).format(new Date()));
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

const FEATURES = [
  { icon: <NotificationOutlined />, title: 'Alertas por e-mail', text: 'Aviso antes do prazo e quando algo atrasa.' },
  { icon: <BarChartOutlined />, title: 'Painel e relatórios', text: 'O mês inteiro num olhar, com gráficos.' },
  { icon: <SafetyCertificateOutlined />, title: 'Cada uma no seu acesso', text: 'Cada pessoa vê só as atividades dela.' },
];

export function LoginPage() {
  const { user, login } = useAuthController();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [capsLock, setCapsLock] = useState(false);
  const [shake, setShake] = useState(false);
  const stage = useRef<HTMLElement>(null);

  if (user) {
    const to = user.mustChangePassword ? '/alterar-senha' : (from ?? homeFor(user.permissions));
    return <Navigate to={to} replace />;
  }

  const onFinish = async (v: { email: string; password: string }) => {
    const me = await login.mutateAsync(v).catch(() => null);
    if (!me) return setShake(true);
    if (me.mustChangePassword) return navigate('/alterar-senha', { replace: true });
    navigate(from ?? homeFor(me.permissions), { replace: true });
  };

  // Brilho que segue o mouse e leve paralaxe dos cartões (só com mouse; sem efeito em toque).
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    stage.current.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    stage.current.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    stage.current.style.setProperty('--px', (x - 0.5).toFixed(3));
    stage.current.style.setProperty('--py', (y - 0.5).toFixed(3));
  };
  const onKey = (e: KeyboardEvent) => setCapsLock(e.getModifierState?.('CapsLock') ?? false);

  return (
    <main className="lg" ref={stage} onPointerMove={onPointerMove}>
      <style>{CSS}</style>
      <div className="lg-aurora" aria-hidden>
        <span className="lg-blob lg-b1" />
        <span className="lg-blob lg-b2" />
        <span className="lg-blob lg-b3" />
        <span className="lg-spot" />
        <span className="lg-grain" />
      </div>
      <ThemeToggle style={{ position: 'fixed', top: 16, right: 16, zIndex: 5 }} />

      <section className="lg-show" aria-label={`${BRAND.company} · ${BRAND.product}`}>
        <img className="lg-logo" src={BRAND.logo} alt={`${BRAND.company}`} width={300} />
        <h1 className="lg-headline">
          Suas obrigações fiscais,
          <br />
          <span className="lg-gold">sempre em dia.</span>
        </h1>
        <p className="lg-lead">{BRAND.tagline} — prazos, entregas e relatórios num só lugar.</p>

        {/* Ilustração: cartões de exemplo flutuando (decorativos) */}
        <div className="lg-cards" aria-hidden>
          <div className="lg-card lg-c1">
            <CheckCircleFilled className="lg-ic ok" />
            <div>
              <b>SPED Fiscal</b>
              <small>Concluída antes do prazo</small>
            </div>
          </div>
          <div className="lg-card lg-c2">
            <ClockCircleFilled className="lg-ic warn" />
            <div>
              <b>Imposto ICMS</b>
              <small>Vence em 3 dias</small>
            </div>
          </div>
          <div className="lg-card lg-c3">
            <svg width="46" height="46" viewBox="0 0 46 46">
              <circle cx="23" cy="23" r="19" fill="none" strokeWidth="5" className="lg-ring-bg" />
              <circle cx="23" cy="23" r="19" fill="none" strokeWidth="5" strokeLinecap="round" className="lg-ring" pathLength="100" strokeDasharray="100" />
            </svg>
            <div>
              <b>Mês em dia</b>
              <small>Andamento das entregas</small>
            </div>
          </div>
        </div>

        <ul className="lg-feats">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <span className="lg-fi">{f.icon}</span>
              <span>
                <b>{f.title}</b>
                <small>{f.text}</small>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="lg-side">
        <img className="lg-logo-sm" src={BRAND.logo} alt={`${BRAND.company}`} width={210} />
        <div className={`lg-form${shake ? ' lg-shake' : ''}`} onAnimationEnd={(e) => e.animationName === 'lg-shake' && setShake(false)}>
          <p className="lg-hello">{greeting()}!</p>
          <h2 className="lg-title">Entrar no {BRAND.product}</h2>
          <p className="lg-sub">Use o e-mail e a senha que a Denise cadastrou para você.</p>
          {login.isError && <Alert type="error" showIcon message={login.error.message} style={{ marginBottom: 16 }} />}
          <Form layout="vertical" onFinish={onFinish} requiredMark={false} disabled={login.isPending} size="large">
            <Form.Item
              name="email"
              label="E-mail"
              rules={[
                { required: true, message: 'Informe o e-mail' },
                { type: 'email', message: 'E-mail inválido' },
              ]}
            >
              <Input prefix={<MailOutlined />} autoComplete="username" autoFocus placeholder="seu.email@exemplo.com" />
            </Form.Item>
            <Form.Item
              name="password"
              label="Senha"
              rules={[{ required: true, message: 'Informe a senha' }]}
              extra={
                capsLock ? (
                  <span className="lg-caps" role="status">
                    <WarningFilled /> Caps Lock está ligado
                  </span>
                ) : undefined
              }
            >
              <Input.Password prefix={<LockOutlined />} autoComplete="current-password" onKeyDown={onKey} onKeyUp={onKey} placeholder="Sua senha" />
            </Form.Item>
            <div className="lg-forgot">
              <Link to="/esqueci-senha">Esqueci minha senha</Link>
            </div>
            <Button type="primary" htmlType="submit" block loading={login.isPending} className="lg-btn">
              Entrar
            </Button>
          </Form>
        </div>
        <p className="lg-foot">
          © {new Date().getFullYear()} {BRAND.company} · {BRAND.product}
        </p>
      </section>
    </main>
  );
}

const CSS = `
.lg {
  --lg-bg: #120e10; --lg-ink: #f6ebe7; --lg-ink2: rgba(246,235,231,.72); --lg-ink3: rgba(246,235,231,.5);
  --lg-gold: #d9a69c; --lg-gold2: #f3d3c8; --lg-deep: #9c5a52;
  --lg-panel: rgba(28,22,24,.72); --lg-line: rgba(217,166,156,.22); --lg-card: rgba(255,255,255,.06);
  --lg-blob1: rgba(183,110,121,.45); --lg-blob2: rgba(217,166,156,.30); --lg-blob3: rgba(156,90,82,.40);
  --lg-spot: rgba(243,211,200,.14); --lg-shadow: 0 24px 60px rgba(0,0,0,.45);
  --mx: 30%; --my: 30%; --px: 0; --py: 0;
  position: relative; min-height: 100vh; display: grid; grid-template-columns: 1.15fr 1fr; overflow: hidden;
  background: var(--lg-bg); color: var(--lg-ink);
}
[data-theme='light'] .lg {
  --lg-bg: #fdf6f4; --lg-ink: #3d2428; --lg-ink2: #6b4a4f; --lg-ink3: #9a7c80;
  --lg-gold: #9c5a52; --lg-gold2: #c98a7e; --lg-deep: #7d433c;
  --lg-panel: rgba(255,255,255,.82); --lg-line: #efd3cd; --lg-card: rgba(255,255,255,.75);
  --lg-blob1: rgba(248,200,190,.75); --lg-blob2: rgba(253,226,218,.9); --lg-blob3: rgba(230,170,160,.45);
  --lg-spot: rgba(255,255,255,.6); --lg-shadow: 0 24px 60px rgba(156,90,82,.18);
}
.lg-aurora { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.lg-blob { position: absolute; border-radius: 50%; filter: blur(70px); will-change: transform; }
.lg-b1 { width: 52vw; height: 52vw; left: -14vw; top: -18vw; background: var(--lg-blob1); animation: lg-drift1 22s ease-in-out infinite alternate; }
.lg-b2 { width: 38vw; height: 38vw; left: 28vw; top: 46vh; background: var(--lg-blob2); animation: lg-drift2 26s ease-in-out infinite alternate; }
.lg-b3 { width: 34vw; height: 34vw; right: -10vw; top: -8vw; background: var(--lg-blob3); animation: lg-drift3 30s ease-in-out infinite alternate; }
.lg-spot { position: absolute; inset: 0; background: radial-gradient(420px circle at var(--mx) var(--my), var(--lg-spot), transparent 60%); transition: background .08s; }
.lg-grain { position: absolute; inset: 0; opacity: .05; background-image: radial-gradient(rgba(255,255,255,.8) 1px, transparent 1px); background-size: 3px 3px; mix-blend-mode: overlay; }
@keyframes lg-drift1 { to { transform: translate(8vw, 6vh) scale(1.12); } }
@keyframes lg-drift2 { to { transform: translate(-10vw, -8vh) scale(.92); } }
@keyframes lg-drift3 { to { transform: translate(-6vw, 10vh) scale(1.08); } }

.lg-show { position: relative; z-index: 1; display: flex; flex-direction: column; justify-content: center; padding: 56px 6vw; gap: 22px; }
.lg-logo { width: 250px; max-width: 60%; height: auto; animation: lg-up .8s ease both; }
.lg-headline { margin: 0; font-family: 'Cormorant Garamond', Garamond, Georgia, serif; font-weight: 600; font-size: clamp(34px, 3.6vw, 54px); line-height: 1.08; letter-spacing: .3px; color: var(--lg-ink); animation: lg-up .8s .08s ease both; }
.lg-gold { background: linear-gradient(100deg, var(--lg-deep), var(--lg-gold) 35%, var(--lg-gold2) 50%, var(--lg-gold) 65%, var(--lg-deep)); background-size: 220% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: lg-shine 6s linear infinite; }
@keyframes lg-shine { to { background-position: -220% 0; } }
.lg-lead { margin: 0; max-width: 460px; font-size: 16px; color: var(--lg-ink2); animation: lg-up .8s .16s ease both; }

.lg-cards { position: relative; height: 186px; max-width: 520px; margin: 6px 0 4px; }
.lg-card { position: absolute; display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 14px;
  background: var(--lg-card); border: 1px solid var(--lg-line); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  box-shadow: var(--lg-shadow); color: var(--lg-ink); transition: transform .25s ease-out; }
.lg-card b { display: block; font-size: 14px; } .lg-card small { display: block; font-size: 12px; color: var(--lg-ink3); }
.lg-c1 { left: 0; top: 8px; transform: translate(calc(var(--px) * -18px), calc(var(--py) * -12px)); animation: lg-float 6s ease-in-out infinite; }
.lg-c2 { left: 236px; top: 40px; transform: translate(calc(var(--px) * 26px), calc(var(--py) * 18px)); animation: lg-float 7s 1s ease-in-out infinite; }
.lg-c3 { left: 56px; top: 112px; transform: translate(calc(var(--px) * -10px), calc(var(--py) * 22px)); animation: lg-float 8s .5s ease-in-out infinite; }
.lg-ic { font-size: 22px; } .lg-ic.ok { color: #22c55e; } .lg-ic.warn { color: #eab308; }
.lg-ring-bg { stroke: var(--lg-line); } .lg-ring { stroke: var(--lg-gold); transform: rotate(-90deg); transform-origin: 50% 50%; animation: lg-ring 2.2s .6s ease forwards; stroke-dashoffset: 100; }
@keyframes lg-ring { to { stroke-dashoffset: 28; } }
@keyframes lg-float { 50% { margin-top: -8px; } }

.lg-feats { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; max-width: 460px; animation: lg-up .8s .3s ease both; }
.lg-feats li { display: flex; gap: 12px; align-items: flex-start; }
.lg-feats b { display: block; font-size: 14px; color: var(--lg-ink); } .lg-feats small { display: block; font-size: 13px; color: var(--lg-ink3); }
.lg-fi { flex: none; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: var(--lg-gold); background: var(--lg-card); border: 1px solid var(--lg-line); }

.lg-side { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 24px; gap: 18px; }
.lg-logo-sm { display: none; width: 190px; height: auto; }
.lg-form { box-sizing: border-box; width: 100%; max-width: 410px; padding: 36px 34px 28px; border-radius: 22px; background: var(--lg-panel); border: 1px solid var(--lg-line);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); box-shadow: var(--lg-shadow); position: relative; animation: lg-up .7s .12s ease both; }
.lg-form::before { content: ''; position: absolute; inset: -1px; border-radius: inherit; padding: 1px; pointer-events: none;
  background: linear-gradient(140deg, var(--lg-gold2), transparent 35%, transparent 65%, var(--lg-gold));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; opacity: .7; }
.lg-hello { margin: 0; font-size: 14px; color: var(--lg-gold); font-weight: 600; letter-spacing: .3px; }
.lg-title { margin: 4px 0 6px; font-size: 26px; font-weight: 700; color: var(--lg-ink); }
.lg-sub { margin: 0 0 22px; font-size: 14px; color: var(--lg-ink3); }
.lg-form .ant-form-item-label > label { color: var(--lg-ink2); }
.lg-forgot { text-align: right; margin: -10px 0 20px; }
.lg-caps { color: #eab308; font-size: 12px; display: inline-flex; gap: 6px; align-items: center; }
.lg-btn.ant-btn { height: 48px; font-weight: 600; letter-spacing: .3px; border: 0; position: relative; overflow: hidden;
  background: linear-gradient(110deg, var(--lg-deep), var(--lg-gold) 55%, var(--lg-gold2)); color: #1a1214; box-shadow: 0 10px 24px rgba(156,90,82,.35); transition: transform .15s, box-shadow .15s; }
[data-theme='light'] .lg-btn.ant-btn { color: #fff; background: linear-gradient(110deg, #7d433c, #9c5a52 55%, #b4746a); }
.lg-btn.ant-btn:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 14px 30px rgba(156,90,82,.45); color: inherit; }
.lg-btn.ant-btn::after { content: ''; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.35), transparent); transform: skewX(-20deg); }
.lg-btn.ant-btn:not(:disabled):hover::after { animation: lg-sweep .9s ease; }
@keyframes lg-sweep { to { left: 130%; } }
.lg-foot { margin: 0; font-size: 12px; color: var(--lg-ink3); }
.lg-shake { animation: lg-shake .45s ease both; }
@keyframes lg-shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
@keyframes lg-up { from { opacity: 0; transform: translateY(14px); } }

@media (max-width: 960px) {
  .lg { grid-template-columns: 1fr; }
  .lg-show { display: none; }
  .lg-logo-sm { display: block; }
  .lg-side { min-height: 100vh; padding: 64px 16px 24px; }
  .lg-form { padding: 28px 22px 22px; }
}
@media (prefers-reduced-motion: reduce) {
  .lg *, .lg *::before, .lg *::after { animation: none !important; transition: none !important; }
  .lg-ring { stroke-dashoffset: 28; }
}
`;
