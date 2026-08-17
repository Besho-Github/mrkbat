import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Send, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

type ChatMessage = {
  role: 'assistant' | 'user';
  text: string;
  answerType?: string;
  confidence?: 'high' | 'medium' | 'low';
};

type UiAction = {
  route?: string;
  target?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://10.10.50.220:3000/api';

const GUIDE_TARGETS: Record<string, string[]> = {
  dashboard_cards: ['.card', '.page-title', 'main'],
  vehicles_add_button: ['[data-guide="add-vehicle-button"]', '[data-guide="nav-المركبات"]', 'main'],
  vehicles_search: ['input[placeholder*="مركبات"]', '.table', 'main'],
  vehicles_table: ['.table-container', '.table', 'main'],
  drivers_add_button: ['[data-guide="add-driver-button"]', '[data-guide="nav-السائقين"]', 'main'],
  drivers_search: ['input[placeholder*="سائق"]', '.table', 'main'],
  drivers_table: ['.table-container', '.table', 'main'],
  trips_table: ['.table', '.page-title', 'main'],
  maintenance_list: ['.table', '.page-title', 'main'],
  fuel_table: ['.table', '.page-title', 'main'],
  documents_table: ['.table', '.page-title', 'main'],
  reports_summary: ['.surface-panel', '.page-title', 'main'],
  settings_users: ['.table', '.page-title', 'main'],
  notifications_list: ['.table', '.page-title', 'main'],
  map_canvas: ['#map', '.leaflet-container', 'main'],
};

const QUERY_UI_RULES: Array<{ test: RegExp; route: string; target: string }> = [
  { test: /(لوحة|داش|إحصا|احصا|cards?)/i, route: '/لوحة-التحكم', target: 'dashboard_cards' },
  { test: /(فين|ازاي|أزاي|اعمل|انشئ|أضيف|اضيف).*(مركب|سيار)|زرار.*(مركب|سيار)/i, route: '/المركبات', target: 'vehicles_add_button' },
  { test: /(مركب|سيار|لوحة)/i, route: '/المركبات', target: 'vehicles_search' },
  { test: /(فين|ازاي|أزاي|اعمل|انشئ|أضيف|اضيف).*(سائق|driver)|زرار.*(سائق|driver)/i, route: '/السائقين', target: 'drivers_add_button' },
  { test: /(سائق|driver|رخص|license)/i, route: '/السائقين', target: 'drivers_search' },
  { test: /(رحل|trip)/i, route: '/الرحلات', target: 'trips_table' },
  { test: /(صيان|maintenance)/i, route: '/الصيانة', target: 'maintenance_list' },
  { test: /(وقود|fuel)/i, route: '/الوقود', target: 'fuel_table' },
  { test: /(مستند|document)/i, route: '/المستندات', target: 'documents_table' },
  { test: /(تقرير|تحليل|analytics|report)/i, route: '/التقارير', target: 'reports_summary' },
  { test: /(اعداد|إعداد|settings|user|مستخدم)/i, route: '/الإعدادات', target: 'settings_users' },
  { test: /(اشعار|إشعار|notification)/i, route: '/الإشعارات', target: 'notifications_list' },
  { test: /(خريط|map)/i, route: '/الخريطة', target: 'map_canvas' },
];

function deriveUiAction(question: string): UiAction | null {
  const q = String(question || '').trim();
  if (!q) return null;
  const matched = QUERY_UI_RULES.find((rule) => rule.test.test(q));
  if (!matched) return null;
  return { route: matched.route, target: matched.target };
}

const ChatbotWidget = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'أهلاً! أنا مساعد النظام. اسألني عن المركبات، السائقين، الرحلات، الوقود، الصيانة أو المستندات.',
    },
  ]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, open]);

  const highlightTarget = (target?: string) => {
    const selectors = target && GUIDE_TARGETS[target] ? GUIDE_TARGETS[target] : ['main'];
    const trySelect = (selectorList: string[]) => {
      for (const selector of selectorList) {
        const element = document.querySelector(selector) as HTMLElement | null;
        if (element) return element;
      }
      return null;
    };

    let attempt = 0;
    const maxAttempts = 8;
    const run = () => {
      attempt += 1;
      const element = trySelect(selectors);
      if (!element) {
        if (attempt < maxAttempts) {
          window.setTimeout(run, 180);
        }
        return;
      }
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.remove('chatbot-guide-pulse');
      // Reflow to restart animation on repeated guides.
      void element.offsetWidth;
      element.classList.add('chatbot-guide-pulse');
      window.setTimeout(() => element.classList.remove('chatbot-guide-pulse'), 2600);
    };
    run();
  };

  const executeUiAction = (action: UiAction | null) => {
    if (!action) return;
    const route = action.route;
    if (route) {
      navigate(route);
      window.setTimeout(() => highlightTarget(action.target), 260);
      return;
    }
    highlightTarget(action.target);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setLoading(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        text: String(m.text || '').trim().slice(0, 350),
      }));
      const response = await fetch(`${API_BASE_URL}/chatbot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history,
          actor: {
            role: user?.role || null,
            id: user?.id || null,
          },
        }),
      });

      const payload = await response.json();
      const reply = typeof payload?.reply === 'string' ? payload.reply : 'تعذر الحصول على رد الآن.';
      const uiActionFromPayload: UiAction | null =
        payload?.uiAction && typeof payload.uiAction === 'object'
          ? { route: payload.uiAction.route, target: payload.uiAction.target }
          : null;
      const fallbackAction = deriveUiAction(question);
      executeUiAction(uiActionFromPayload || fallbackAction);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        text: reply,
        answerType: payload?.answerType,
        confidence: payload?.confidence,
      }]);
    } catch (_) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'حدث خطأ أثناء الاتصال بالمساعد. حاول مرة أخرى.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {open ? (
        <div className="flex h-[520px] w-[360px] flex-col overflow-hidden rounded-2xl border border-[#e6d7c5] bg-[#fffaf3]">
          <div className="flex items-center justify-between border-b border-[#e6d7c5] bg-[#f5e9da] px-4 py-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#5f4f40]" />
              <span className="font-bold text-[#3f3429]">مساعد المركبات</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-[#6f5e4c] hover:bg-[#eddccb]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-xl px-3 py-2 text-sm leading-6 ${
                    message.role === 'user'
                      ? 'bg-[#dcc4a4] text-[#3c3127]'
                      : message.answerType === 'clarification'
                        ? 'border border-[#d8c4ab] bg-[#f7eee2] text-[#4f4032]'
                        : 'bg-[#f2e6d7] text-[#4f4032]'
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}
            {loading && <div className="text-xs text-[#8f7b66]">جاري التفكير...</div>}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={onSubmit} className="border-t border-[#e6d7c5] bg-[#fffaf3] p-3">
            <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="اكتب سؤالك هنا..."
                className="input h-11 min-h-0 flex-1 !bg-[#fdf8f1] !text-[#4a3d30]"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length === 0}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#dcc4a4] text-[#3f3429] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-[#dcc4a4] px-4 py-3 text-sm font-bold text-[#3f3429]"
        >
          <MessageCircle className="h-5 w-5" />
          شات بوت
        </button>
      )}
    </div>
  );
};

export default ChatbotWidget;
