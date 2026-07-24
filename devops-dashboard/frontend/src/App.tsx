import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard, GitBranch, Terminal, Activity, Box, Settings,
  BellRing, Play, XCircle, AlertTriangle, ShieldAlert,
  Info, Search, Sliders, Shield, Key, Layers, Server,
  Home, TerminalSquare, Trash2, Globe, MoreVertical, LogOut, Loader2
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

// --- UTILITIES ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- CORE UI PRIMITIVES ---
const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("bg-zinc-900/40 border border-zinc-800/80 rounded-xl overflow-hidden", className)}>
    {children}
  </div>
);

const CardContent = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("p-6", className)}>{children}</div>
);

const StatusBadge = ({ status }: { status: 'success' | 'failed' | 'running' | 'idle' | 'stopped' }) => {
  const configs = {
    success: { bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label: 'Passed' },
    failed: { bg: 'bg-red-500/10 text-red-400 border-red-500/20', label: 'Failed' },
    running: { bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse', label: 'Running' },
    idle: { bg: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20', label: 'Idle' },
    stopped: { bg: 'bg-zinc-500/10 text-zinc-500 border-zinc-800', label: 'Stopped' },
  };
  const config = configs[status];
  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium border font-mono", config.bg)}>
      {config.label}
    </span>
  );
};

// --- MOCK DATA SYSTEMS ---
const telemetryData = [
  { time: '10:00', cpu: 42, ram: 68, network: 120 },
  { time: '10:05', cpu: 55, ram: 70, network: 145 },
  { time: '10:10', cpu: 48, ram: 69, network: 110 },
  { time: '10:15', cpu: 78, ram: 75, network: 290 },
  { time: '10:20', cpu: 51, ram: 72, network: 165 },
  { time: '10:25', cpu: 44, ram: 71, network: 130 },
];

const mockPipelines = [
  { id: 'pip-882', branch: 'main', commit: 'fe42a10', message: 'Merge pull request #14 from feature/auth', status: 'success', duration: '2m 14s', time: '5 mins ago' },
  { id: 'pip-881', branch: 'main', commit: '9c0a1b2', message: 'fix: resolve payment webhooks race condition', status: 'running', duration: '1m 05s', time: 'Just now' },
  { id: 'pip-880', branch: 'staging', commit: 'a1b2c3d', message: 'feat: add global localization structures', status: 'failed', duration: '42s', time: '1 hour ago' },
];

const mockLogs = [
  '[2026-07-10 15:04:12] [INFO] Starting NexusOps Kernel pipeline engine v2.4.1...',
  '[2026-07-10 15:04:14] [INFO] Validating production topology variables... OK',
  '[2026-07-10 15:04:15] [DEBUG] Syncing localized cluster state with redis cluster instances.',
  '[2026-07-10 15:04:18] [WARN] Node "worker-node-4b" reported high scheduling latency threshold.',
  '[2026-07-10 15:04:22] [ERROR] TCP Connection pool exhausted on auth-db connection string proxy link.',
  '[2026-07-10 15:04:23] [INFO] Auto-recovering network connection tunnel pool structure... Reconnected.',
];

const mockDeployments = [
  { id: 'dep-01', name: 'user-dashboard-prod', env: 'Production', version: 'v2.4.0', status: 'success', cluster: 'aws-us-east-1' },
  { id: 'dep-02', name: 'payment-gateway', env: 'Production', version: 'v2.3.9', status: 'success', cluster: 'aws-us-east-1' },
  { id: 'dep-03', name: 'auth-service-staging', env: 'Staging', version: 'v2.4.1-rc1', status: 'running', cluster: 'aws-us-west-2' },
  { id: 'dep-04', name: 'analytics-worker', env: 'Preview', version: 'feat-charts-v1', status: 'stopped', cluster: 'gcp-eu-west-1' },
];

const mockAlerts = [
  { id: 'alt-001', title: 'High Memory Utilization', message: 'user-dashboard-prod memory usage exceeded 90% for 5 minutes.', severity: 'critical', service: 'user-dashboard', timestamp: '10 mins ago' },
  { id: 'alt-002', title: 'Database Latency Spike', message: 'Primary DB cluster read latency spiked above 500ms.', severity: 'warning', service: 'db-cluster-main', timestamp: '45 mins ago' },
  { id: 'alt-003', title: 'New Node Provisioned', message: 'Autoscaler successfully provisioned node-worker-992.', severity: 'info', service: 'k8s-autoscaler', timestamp: '2 hours ago' },
];

// --- VIEW COMPONENTS ---

const DashboardView = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <Card><CardContent><div className="flex justify-between"><span className="text-sm text-zinc-400">Cluster Health</span><Server className="w-4 h-4 text-emerald-400" /></div><p className="text-2xl font-semibold mt-2 text-zinc-100">99.98%</p></CardContent></Card>
      <Card><CardContent><div className="flex justify-between"><span className="text-sm text-zinc-400">Active Containers</span><Box className="w-4 h-4 text-indigo-400" /></div><p className="text-2xl font-semibold mt-2 text-zinc-100">142 / 145</p></CardContent></Card>
      <Card><CardContent><div className="flex justify-between"><span className="text-sm text-zinc-400">Incident Alerts</span><AlertTriangle className="w-4 h-4 text-amber-400" /></div><p className="text-2xl font-semibold mt-2 text-zinc-100">2 Active</p></CardContent></Card>
    </div>
    <Card>
      <CardContent>
        <h3 className="text-sm font-medium text-zinc-300 mb-4">Live Infrastructure Telemetry</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={telemetryData}>
              <XAxis dataKey="time" stroke="#3f3f46" fontSize={12} />
              <YAxis stroke="#3f3f46" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a' }} />
              <Area type="monotone" dataKey="cpu" stroke="#818cf8" fill="url(#colorCpu)" />
              <defs><linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#818cf8" stopOpacity={0.2}/><stop offset="95%" stopColor="#818cf8" stopOpacity={0}/></linearGradient></defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  </div>
);

const PipelinesView = () => (
  <Card>
    <CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-xs text-zinc-400 bg-zinc-900/20">
              <th className="p-4 font-medium">Pipeline ID</th>
              <th className="p-4 font-medium">Branch / Commit</th>
              <th className="p-4 font-medium">Commit Message</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50 text-sm">
            {mockPipelines.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-900/20 transition-colors">
                <td className="p-4 font-mono font-medium text-indigo-400">{p.id}</td>
                <td className="p-4"><div className="font-mono text-xs text-zinc-300">{p.branch}</div><div className="text-xs text-zinc-500">{p.commit}</div></td>
                <td className="p-4 text-zinc-300 max-w-xs truncate">{p.message}</td>
                <td className="p-4"><StatusBadge status={p.status as any} /></td>
                <td className="p-4 text-xs text-zinc-400 font-mono">{p.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CardContent>
  </Card>
);

const LogsView = () => {
  const [logs, setLogs] = useState<string[]>(mockLogs);
  const [filter, setFilter] = useState('');
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      const liveMessages = [
        `[INFO] Inbound request health check verified from gateway proxy route.`,
        `[DEBUG] Garbage collector swept memory footprint successfully.`,
        `[INFO] Sync task executed context frame references.`
      ];
      const randomMsg = `[${new Date().toISOString().replace('T', ' ').substring(0, 19)}] ${liveMessages[Math.floor(Math.random() * liveMessages.length)]}`;
      setLogs(prev => [...prev, randomMsg]);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const filteredLogs = logs.filter(log => log.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex bg-zinc-900 border border-zinc-800 rounded-lg p-2 max-w-md items-center gap-2">
        <Search className="w-4 h-4 text-zinc-500 ml-1" />
        <input
          type="text" placeholder="Filter system logs..."
          className="bg-transparent border-none text-sm outline-none text-zinc-200 w-full"
          value={filter} onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-5 font-mono text-xs leading-relaxed text-zinc-400 h-[450px] overflow-y-auto shadow-inner">
        {filteredLogs.map((log, i) => {
          let logColor = "text-zinc-400";
          if (log.includes("[ERROR]")) logColor = "text-red-400 font-semibold";
          if (log.includes("[WARN]")) logColor = "text-amber-400";
          if (log.includes("[INFO]")) logColor = "text-blue-400";
          return <div key={i} className={cn("py-0.5 border-b border-zinc-900/20", logColor)}>{log}</div>;
        })}
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
};

const MonitoringView = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardContent>
          <h3 className="text-sm font-medium text-zinc-400 mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-indigo-400" /> API Gateway Latency (ms)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="time" stroke="#52525b" />
                <YAxis stroke="#52525b" />
                <Tooltip contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a' }} />
                <Line type="monotone" dataKey="network" stroke="#6366f1" strokeWidth={2} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <h3 className="text-sm font-medium text-zinc-400 mb-4 flex items-center gap-2"><Layers className="w-4 h-4 text-emerald-400" /> RAM Allocation Profiles</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="time" stroke="#52525b" />
                <YAxis stroke="#52525b" />
                <Tooltip contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a' }} />
                <Area type="monotone" dataKey="ram" stroke="#10b981" fill="#10b981" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
);

const DeploymentsView = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
    {mockDeployments.map((d) => (
      <Card key={d.id} className="hover:border-zinc-700/80 transition-all">
        <CardContent className="flex flex-col justify-between h-full space-y-4">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-base font-semibold text-zinc-200">{d.name}</h3>
              <p className="text-xs text-zinc-500 font-mono mt-1">{d.cluster} • {d.version}</p>
            </div>
            <span className={cn("px-2 py-0.5 rounded text-[11px] font-medium border",
              d.env === 'Production' ? 'bg-red-500/10 text-red-400 border-red-500/10' : 'bg-zinc-800 text-zinc-400 border-zinc-700'
            )}>{d.env}</span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60">
            <StatusBadge status={d.status as any} />
            <div className="flex gap-2">
              <button className="text-xs px-3 py-1.5 bg-zinc-800 text-zinc-300 rounded hover:bg-zinc-700 transition-colors">Restart</button>
              <button className="text-xs px-3 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded hover:text-zinc-200 transition-colors"><MoreVertical className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        </CardContent>
      </Card>
    ))}
  </div>
);

const SettingsView = () => {
  const { user, logout, logoutAll, deleteAccount, changePassword, error, clearError } = useAuth();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await deleteAccount(password);
    } catch {
      // error shown below via context
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      // changePassword clears the session server-side; AuthProvider's
      // user state is now null, so the app will render the login screen.
    } catch {
      // error shown below via context
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutAll = async () => {
    setSigningOutAll(true);
    try {
      await logoutAll();
    } finally {
      setSigningOutAll(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-1 space-y-2">
        <button className="w-full text-left px-3 py-2 text-sm bg-zinc-900 text-zinc-100 rounded-lg border border-zinc-800 flex items-center gap-2"><Sliders className="w-4 h-4" /> General Config</button>
        <button className="w-full text-left px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-900/40 rounded-lg flex items-center gap-2"><Shield className="w-4 h-4" /> Role Access Matrix</button>
        <button className="w-full text-left px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-900/40 rounded-lg flex items-center gap-2"><Key className="w-4 h-4" /> Security Credentials</button>
      </div>
      <div className="md:col-span-2 space-y-6">
        <Card>
          <CardContent className="space-y-3">
            <h3 className="text-base font-medium text-zinc-200">Account</h3>
            <p className="text-sm text-zinc-400">Signed in as <span className="text-zinc-200">{user?.email}</span></p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => logout()}
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4" /> Sign out
              </button>
              <button
                onClick={handleLogoutAll}
                disabled={signingOutAll}
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 text-zinc-200 rounded-lg text-sm font-medium transition-colors"
              >
                {signingOutAll && <Loader2 className="w-4 h-4 animate-spin" />}
                Sign out everywhere
              </button>
              <button
                onClick={() => { setShowChangePassword((v) => !v); clearError(); }}
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-sm font-medium transition-colors"
              >
                <Key className="w-4 h-4" /> Change password
              </button>
            </div>

            {showChangePassword && (
              <form onSubmit={handleChangePassword} className="space-y-3 border-t border-zinc-800 pt-3 mt-1">
                {error && (
                  <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">Current password</label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => { setCurrentPassword(e.target.value); clearError(); }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-indigo-600 transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">New password</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); clearError(); }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-indigo-600 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Update password
                </button>
                <p className="text-[11px] text-zinc-500">Changing your password signs you out of every device, including this one.</p>
              </form>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4">
            <h3 className="text-base font-medium text-zinc-200">GitHub Repository Webhook</h3>
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Webhook Target Endpoint URL</label>
              <input type="text" readOnly value="https://api.nexusops.io/v1/webhooks/github/receiver-hash" className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm font-mono text-zinc-400 outline-none" />
            </div>
            <button className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-zinc-100 rounded-lg text-sm font-medium transition-colors">Rotate Secret Key Token</button>
          </CardContent>
        </Card>
        <Card className="border-red-900/40 bg-red-950/5">
          <CardContent className="space-y-3">
            <h3 className="text-base font-semibold text-red-400 flex items-center gap-2"><Trash2 className="w-4 h-4" /> Danger Zone</h3>
            <p className="text-sm text-zinc-400">Deleting your account is permanent and immediately removes your access and data. This cannot be undone.</p>
            {!showDeleteConfirm ? (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 bg-red-900/20 hover:bg-red-900/40 border border-red-800/30 text-red-400 rounded-lg text-sm font-medium transition-colors"
              >
                Delete Account
              </button>
            ) : (
              <form onSubmit={handleDelete} className="space-y-3 border-t border-red-900/30 pt-3">
                {error && (
                  <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs text-zinc-400">Confirm your password to permanently delete your account</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); clearError(); }}
                    className="w-full bg-zinc-950 border border-red-900/40 rounded-lg p-2.5 text-sm text-zinc-200 outline-none focus:border-red-700 transition-colors"
                    placeholder="Current password"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Permanently delete my account
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowDeleteConfirm(false); setPassword(''); clearError(); }}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const AlertsView = () => {
  const severityStyle = (sev: string) => {
    if (sev === 'critical') return 'bg-red-500/10 text-red-400 border-red-500/20';
    if (sev === 'warning') return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
  };

  return (
    <Card>
      <CardContent className="p-0 divide-y divide-zinc-800/60">
        {mockAlerts.map((a) => (
          <div key={a.id} className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-zinc-900/10 transition-colors">
            <div className="flex items-start gap-3.5">
              <div className={cn("p-2 rounded-lg border mt-0.5", severityStyle(a.severity))}>
                {a.severity === 'critical' ? <ShieldAlert className="w-4 h-4" /> : a.severity === 'warning' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-medium text-zinc-200">{a.title}</h4>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded">{a.service}</span>
                </div>
                <p className="text-xs text-zinc-400 mt-1 max-w-xl">{a.message}</p>
              </div>
            </div>
            <div className="text-xs text-zinc-500 font-mono whitespace-nowrap">{a.timestamp}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

const NotFoundView = ({ onReset }: { onReset: () => void }) => (
  <div className="h-[500px] flex flex-col items-center justify-center text-center relative overflow-hidden">
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-red-500/5 blur-[80px] pointer-events-none" />
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative z-10 space-y-4">
      <div className="w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center mx-auto shadow-xl">
        <TerminalSquare className="w-7 h-7 text-zinc-500" />
      </div>
      <h1 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-zinc-100 to-zinc-500 tracking-tighter">404</h1>
      <h2 className="text-lg font-medium text-zinc-200">Environment Not Found</h2>
      <p className="text-xs text-zinc-400 max-w-xs mx-auto">The requested route or resource does not exist, or you may lack permission to view it.</p>
      <button onClick={onReset} className="inline-flex items-center gap-2 bg-zinc-100 hover:bg-white text-zinc-900 px-4 py-2 rounded-lg text-xs font-medium transition-all shadow-md mt-2">
        <Home className="w-3.5 h-3.5" /> Back to Dashboard
      </button>
    </motion.div>
  </div>
);

// --- MAIN APP ---
function Dashboard() {
  const [currentPage, setCurrentPage] = useState<string>('Dashboard');

  const navigationItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Pipelines', icon: GitBranch },
    { name: 'Logs', icon: Terminal },
    { name: 'Monitoring', icon: Activity },
    { name: 'Deployments', icon: Box },
    { name: 'Settings', icon: Settings },
    { name: 'Alerts', icon: BellRing },
  ];

  return (
    <div className="flex h-screen w-full bg-zinc-950 text-zinc-50 font-sans selection:bg-indigo-500/30 overflow-hidden">

      <aside className="w-64 border-r border-zinc-900 bg-zinc-950 flex flex-col justify-between p-4 shrink-0">
        <div className="space-y-7">
          <div className="flex items-center gap-2.5 font-bold text-base text-zinc-100 tracking-tight px-2 mt-2">
            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-600/20">
              <Box className="w-4 h-4 text-white" />
            </div>
            <span>NexusOps <span className="text-[10px] text-zinc-500 font-mono font-normal">v2.4</span></span>
          </div>

          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.name;
              return (
                <button
                  key={item.name}
                  onClick={() => setCurrentPage(item.name)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 group",
                    isActive
                      ? "bg-zinc-900 text-indigo-400 shadow-sm border border-zinc-800/50"
                      : "text-zinc-400 hover:bg-zinc-900/30 hover:text-zinc-200"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={cn("w-4 h-4 transition-colors", isActive ? "text-indigo-400" : "text-zinc-500 group-hover:text-zinc-400")} />
                    <span>{item.name}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-zinc-900">
          <button
            onClick={() => setCurrentPage('404')}
            className={cn(
              "w-full px-3 py-2 text-left rounded-lg text-xs font-mono flex items-center gap-2 transition-colors",
              currentPage === '404' ? "bg-red-950/20 text-red-400 border border-red-900/30" : "text-zinc-600 hover:text-zinc-400"
            )}
          >
            <XCircle className="w-3.5 h-3.5" />
            [Trigger 404 Error]
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">

        <header className="h-14 border-b border-zinc-900 flex items-center justify-between px-8 bg-zinc-950/50 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <span>root</span>
            <span>/</span>
            <span className="text-zinc-300">{currentPage.toLowerCase()}</span>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-xs font-medium text-zinc-400 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-md hover:bg-zinc-800 transition-colors flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" /> us-east-1
            </button>
            <button className="text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-md shadow-lg shadow-indigo-600/10 transition-all flex items-center gap-1.5">
              <Play className="w-3 h-3 fill-current" /> Deploy
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 bg-zinc-950/30">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="max-w-6xl mx-auto space-y-6"
            >
              {currentPage !== '404' && (
                <div className="border-b border-zinc-900 pb-5">
                  <h1 className="text-xl font-semibold text-zinc-100 tracking-tight">{currentPage}</h1>
                  <p className="text-xs text-zinc-500 mt-1">Operational infrastructure monitoring and live telemetry.</p>
                </div>
              )}

              {currentPage === 'Dashboard' && <DashboardView />}
              {currentPage === 'Pipelines' && <PipelinesView />}
              {currentPage === 'Logs' && <LogsView />}
              {currentPage === 'Monitoring' && <MonitoringView />}
              {currentPage === 'Deployments' && <DeploymentsView />}
              {currentPage === 'Settings' && <SettingsView />}
              {currentPage === 'Alerts' && <AlertsView />}
              {currentPage === '404' && <NotFoundView onReset={() => setCurrentPage('Dashboard')} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

    </div>
  );
}

export default function NexusOpsApp() {
  const { user, loading } = useAuth();
  const [authView, setAuthView] = useState<'login' | 'signup' | 'forgot'>('login');

  // Password reset links land here as /reset-password?token=... — this app
  // has no client-side router, so we just check the URL directly. This
  // takes priority over auth state: even a logged-in user who clicks a
  // reset link (e.g. from a different account) should see the reset form.
  const params = new URLSearchParams(window.location.search);
  const resetToken = window.location.pathname === '/reset-password' ? params.get('token') : null;

  if (resetToken) {
    return (
      <ResetPasswordPage
        token={resetToken}
        onDone={() => {
          window.history.replaceState({}, '', '/');
          setAuthView('login');
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-zinc-950">
        <Loader2 className="w-6 h-6 text-zinc-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    if (authView === 'signup') return <SignupPage onSwitchToLogin={() => setAuthView('login')} />;
    if (authView === 'forgot') return <ForgotPasswordPage onBackToLogin={() => setAuthView('login')} />;
    return (
      <LoginPage
        onSwitchToSignup={() => setAuthView('signup')}
        onForgotPassword={() => setAuthView('forgot')}
      />
    );
  }

  return <Dashboard />;
}
