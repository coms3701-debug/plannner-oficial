import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Home, CheckSquare, Activity, Briefcase, CalendarClock, 
  Plus, Check, ChevronLeft, ChevronRight, Trash2, Edit2, X, User, Settings, 
  Star, Info, LogOut, CreditCard, Download, ListTodo, CheckCircle2, LayoutTemplate, TrendingUp
} from 'lucide-react';

import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ==========================================
// 1. CONFIGURAÇÃO DO FIREBASE (NUVEM)
// ==========================================
let app, auth, db;
const appId = 'planner-full-oficial-premium';

// ⚠️ COLE AS CHAVES DA SUA BASE DE DADOS AQUI (Da Foto 2 do ecrã)
const VERCEL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBSXiZWea-cXvztxKv28YggNOJioqsBobU",
  authDomain: "pf-verbas.firebaseapp.com",
  projectId: "pf-verbas",
  storageBucket: "pf-verbas.firebasestorage.app",
  messagingSenderId: "1048653186555",
  appId: "1:1048653186555:web:081777db3363f690b5f75e"
};

try {
  if (VERCEL_FIREBASE_CONFIG.apiKey) {
    app = initializeApp(VERCEL_FIREBASE_CONFIG);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (error) {
  console.log("Firebase em modo offline.");
}

// ==========================================
// 2. MOTOR DE DADOS HÍBRIDO (LOCAL + NUVEM)
// ==========================================
function useHybridState(key, initialValue, user, db, appId) {
  const [state, setState] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) {
        const parsedItem = JSON.parse(item);
        if (Array.isArray(initialValue) && !Array.isArray(parsedItem)) return initialValue;
        return parsedItem;
      }
      return initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    if (!user || !db) return;
    const docRef = doc(db, 'aplicacoes', appId, 'utilizadores', user.uid, 'dados', key);
    const unsubscribe = onSnapshot(docRef, (snap) => {
      if (snap.exists() && snap.data().valor !== undefined) {
        const cloudVal = snap.data().valor;
        setState((prev) => {
          if (JSON.stringify(prev) !== JSON.stringify(cloudVal)) {
            window.localStorage.setItem(key, JSON.stringify(cloudVal));
            return cloudVal;
          }
          return prev;
        });
      }
    }, (err) => console.log("Aguardando ligação..."));
    return () => unsubscribe();
  }, [user, db, appId, key]);

  const setHybridValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(state) : value;
      setState(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));

      if (user && db) {
        const docRef = doc(db, 'aplicacoes', appId, 'utilizadores', user.uid, 'dados', key);
        setDoc(docRef, { valor: valueToStore }, { merge: true }).catch(e => console.error("Erro cloud", e));
      }
    } catch (error) {
      console.error("Erro ao definir estado", error);
    }
  };

  return [state, setHybridValue];
}

// ==========================================
// 3. CONFIGURAÇÕES INICIAIS
// ==========================================
const INITIAL_TASKS = [
  { id: 1, title: 'Rever carteira de ações', category: 'meta', dueDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0], completed: false }, 
  { id: 2, title: 'Aporte mensal', category: 'pagamento', dueDate: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0], completed: false }
];

const INITIAL_CATEGORIES = [
  { id: 'meta', label: 'Meta' },
  { id: 'pagamento', label: 'Pagamento' },
  { id: 'estudo', label: 'Estudo' },
  { id: 'investimento', label: 'Investimento' }
];

const INITIAL_HABITS_LIST = [
  { id: 'estudo', label: 'Estudo / Conhecimento' },
  { id: 'reserva', label: 'Reserva de Emergência' },
  { id: 'invest', label: 'Investimentos' },
  { id: 'renda_extra', label: 'Renda Extra' },
  { id: 'pensar', label: 'Pensei antes de gastar' }
];

const INITIAL_PORTFOLIO_CATEGORIES = [
  { id: 'reserva', label: 'Reserva de Emergência' },
  { id: 'acoes_br', label: 'Ações Nacionais' },
  { id: 'acoes_intl', label: 'Ações Internacionais' },
  { id: 'fii', label: 'Fundos Imobiliários' },
  { id: 'renda_fixa', label: 'Renda Fixa' },
  { id: 'caixa', label: 'Caixa' }
];

const formatCurrencyInput = (value) => {
  if (!value) return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const numberValue = Number(digits) / 100;
  if (numberValue === 0) return '';
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(numberValue);
};

const parseCurrencyToNumber = (formattedValue) => {
  if (!formattedValue) return 0;
  const digits = String(formattedValue).replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits) / 100 || 0;
};

// ==========================================
// 4. COMPONENTE DE DESLIZE (EDITAR/APAGAR)
// ==========================================
const SwipeableItem = ({ onEdit, onDeleteRequest, children, frontClass = "bg-slate-800 border-slate-700", wrapperClass = "mb-3" }) => {
  const [offset, setOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const isDragging = useRef(false);

  const handleTouchStart = (e) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    isDragging.current = true;
    setIsSwiping(true);
  };

  const handleTouchMove = (e) => {
    if (!isDragging.current) return;
    const diffX = e.touches[0].clientX - startX.current;
    const diffY = e.touches[0].clientY - startY.current;

    // Cancela se deslizar mais para baixo do que para os lados (scroll normal)
    if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 10) {
      isDragging.current = false;
      setOffset(0);
      return;
    }

    let newOffset = diffX;
    if (newOffset > 100) newOffset = 100 + (newOffset - 100) * 0.2; // Limite Editar
    if (newOffset < -100) newOffset = -100 + (newOffset + 100) * 0.2; // Limite Apagar
    setOffset(newOffset);
  };

  const handleTouchEnd = () => {
    isDragging.current = false;
    setIsSwiping(false);
    if (offset > 70) { if(onEdit) onEdit(); } 
    else if (offset < -70) { if(onDeleteRequest) onDeleteRequest(); }
    setOffset(0);
  };

  return (
    <div className={`relative w-full rounded-2xl bg-slate-900 overflow-hidden shadow-sm ${wrapperClass}`}>
      <div className="absolute inset-0 flex justify-between items-center px-5 rounded-2xl font-medium text-white">
        <div className={`flex items-center gap-2 transition-opacity duration-200 ${offset > 20 ? 'opacity-100' : 'opacity-0'} text-blue-400`}>
          <Edit2 className="w-5 h-5" /> <span className="text-sm font-bold">Editar</span>
        </div>
        <div className={`flex items-center gap-2 transition-opacity duration-200 ${offset < -20 ? 'opacity-100' : 'opacity-0'} text-red-500`}>
          <span className="text-sm font-bold">Apagar</span> <Trash2 className="w-5 h-5" />
        </div>
      </div>
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ transform: `translateX(${offset}px)`, touchAction: 'pan-y' }}
        className={`relative w-full rounded-2xl border transition-transform ${!isSwiping ? 'duration-300 ease-out' : 'duration-0'} ${frontClass}`}
      >
        {children}
      </div>
    </div>
  );
};

// ==========================================
// 5. APLICAÇÃO PRINCIPAL
// ==========================================
export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showIconGen, setShowIconGen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!auth) return;
    signInAnonymously(auth);
    return onAuthStateChanged(auth, setUser);
  }, []);
  
  // ESTADOS ORIGINAIS RECUPERADOS
  const [tasks, setTasks] = useHybridState('planner_tasks_premium', INITIAL_TASKS, user, db, appId);
  const [taskCategories, setTaskCategories] = useHybridState('planner_taskCats_premium', INITIAL_CATEGORIES, user, db, appId);
  const [habitsList, setHabitsList] = useHybridState('planner_habitsList_premium', INITIAL_HABITS_LIST, user, db, appId);
  const [habits, setHabits] = useHybridState('planner_habits_premium', {}, user, db, appId);
  const [dailyTasks, setDailyTasks] = useHybridState('planner_dailyTasks_premium', {}, user, db, appId);
  const [portfolioCategories, setPortfolioCategories] = useHybridState('planner_portCats_premium', INITIAL_PORTFOLIO_CATEGORIES, user, db, appId);
  const [prevPortfolioBalance, setPrevPortfolioBalance] = useHybridState('planner_prevBal_premium', '', user, db, appId);
  const [portfolio, setPortfolio] = useHybridState('planner_portfolio_premium', 
    INITIAL_PORTFOLIO_CATEGORIES.reduce((acc, cat) => ({ ...acc, [cat.id]: '' }), {}), user, db, appId
  );
  
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', category: 'meta', dueDate: '' });
  const [editingTaskId, setEditingTaskId] = useState(null);
  
  const [newDailyTask, setNewDailyTask] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date()); 
  
  const [deletePrompt, setDeletePrompt] = useState(null); 
  const [editPrompt, setEditPrompt] = useState(null); 

  // Lógica Financeira
  const safePortfolioCats = Array.isArray(portfolioCategories) ? portfolioCategories : INITIAL_PORTFOLIO_CATEGORIES;
  const currentPortfolioTotal = safePortfolioCats.reduce((acc, cat) => {
    const val = portfolio ? portfolio[cat.id] : '';
    return acc + parseCurrencyToNumber(val);
  }, 0);
  const prevTotalNum = parseCurrencyToNumber(prevPortfolioBalance);
  const portfolioDifference = currentPortfolioTotal - prevTotalNum;
  const isPortfolioPositive = portfolioDifference >= 0;

  // Lógica da Agenda
  const today = new Date(); 
  today.setHours(0, 0, 0, 0);

  const dashboardTasks = useMemo(() => {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    return safeTasks
      .filter(task => !task.completed)
      .map(task => {
        const dueDate = new Date(task.dueDate + 'T00:00:00');
        dueDate.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
        return { ...task, diffDays };
      })
      .filter(task => task.diffDays <= 14)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [tasks]);

  // --- Handlers ---
  const confirmDelete = () => {
    if (!deletePrompt) return;
    if (deletePrompt.type === 'task') setTasks(tasks.filter(t => t.id !== deletePrompt.id));
    else if (deletePrompt.type === 'habit') setHabitsList(habitsList.filter(h => h.id !== deletePrompt.id));
    else if (deletePrompt.type === 'dailyTask') setDailyTasks(prev => ({...prev, [deletePrompt.dateStr]: prev[deletePrompt.dateStr].filter(t => t.id !== deletePrompt.id)}));
    setDeletePrompt(null);
  };

  const handleSaveSimpleEdit = (e) => {
    e.preventDefault();
    if (!editPrompt || !editPrompt.label.trim()) return;
    if (editPrompt.type === 'habit') setHabitsList(habitsList.map(h => h.id === editPrompt.id ? { ...h, label: editPrompt.label } : h));
    else if (editPrompt.type === 'dailyTask') {
      setDailyTasks(prev => ({...prev, [editPrompt.dateStr]: prev[editPrompt.dateStr].map(t => t.id === editPrompt.id ? {...t, text: editPrompt.label} : t)}));
    }
    setEditPrompt(null);
  };

  const handleSaveTask = (e) => {
    e.preventDefault();
    if (!newTask.title || !newTask.dueDate || !newTask.category) return;
    if (editingTaskId) {
      setTasks(tasks.map(t => t.id === editingTaskId ? { ...t, ...newTask } : t));
    } else {
      setTasks([...tasks, { ...newTask, id: Date.now(), completed: false }]);
    }
    setNewTask({ title: '', category: taskCategories[0]?.id || 'meta', dueDate: '' });
    setShowAddTask(false);
    setEditingTaskId(null);
  };

  const openEditTask = (task) => {
    setNewTask({ title: task.title, category: task.category || 'meta', dueDate: task.dueDate });
    setEditingTaskId(task.id);
    setShowAddTask(true);
  };

  const renderDashboard = () => (
    <div className="animate-in fade-in pb-24 relative">
      <div className="sticky top-0 z-30 pt-10 pb-6 px-6 bg-slate-950/95 backdrop-blur-xl border-b border-slate-800 shadow-xl">
        <h1 className="text-2xl font-black text-white italic tracking-tighter">Visão Geral</h1>
        <div className="mt-5 bg-gradient-to-br from-blue-600 to-blue-900 p-6 rounded-[30px] border border-blue-400/30 relative overflow-hidden shadow-2xl">
          <p className="text-[10px] font-black uppercase text-blue-200 tracking-widest mb-1 flex items-center gap-2"><TrendingUp size={14}/> Património Total</p>
          <p className="text-4xl font-bold font-mono text-white tracking-tighter mt-2">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(currentPortfolioTotal)}</p>
          <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-blue-400/20 rounded-full blur-3xl pointer-events-none"></div>
        </div>
      </div>
      
      <div className="mt-8 px-6">
        <h2 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-blue-400" /> Próximos 14 dias
        </h2>
        <div className="bg-slate-900/50 p-4 rounded-[30px] border border-slate-800 shadow-lg">
          {dashboardTasks.length > 0 ? (
            <ul className="space-y-2">
              {dashboardTasks.map(task => {
                let styleClass = task.diffDays < 0 ? 'bg-red-500/10 text-red-400 border-red-500/20' : task.diffDays <= 3 ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' : 'bg-slate-800 border-slate-700 text-slate-300';
                return (
                  <li key={task.id} className={`flex justify-between items-center p-4 rounded-2xl border ${styleClass}`}>
                    <span className="font-bold text-sm truncate pr-2">{task.title}</span>
                    <span className="font-mono text-[10px] font-black tracking-widest shrink-0 opacity-80">{new Date(task.dueDate).toLocaleDateString('pt-BR')}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-8 text-center"><p className="text-slate-500 text-sm font-bold uppercase tracking-widest">Tudo limpo! ✨</p></div>
          )}
        </div>
      </div>
    </div>
  );

  const renderTasks = () => {
    const safeCategories = Array.isArray(taskCategories) ? taskCategories : INITIAL_CATEGORIES;
    return (
      <div className="space-y-6 animate-in fade-in pb-24 px-6 pt-10">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-black text-white italic tracking-tighter">A Minha Agenda</h1>
          <button onClick={() => { setNewTask({ title: '', category: 'meta', dueDate: '' }); setEditingTaskId(null); setShowAddTask(!showAddTask); }} className="bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-2xl shadow-lg transition-all active:scale-95"><Plus className="w-5 h-5" /></button>
        </div>
        
        {showAddTask && (
          <form onSubmit={handleSaveTask} className="bg-slate-800 p-6 rounded-[30px] border border-slate-700 mb-8 shadow-2xl animate-in slide-in-from-top-4">
            <h3 className="text-white font-bold mb-4">{editingTaskId ? 'Editar Meta' : 'Nova Meta'}</h3>
            <div className="space-y-5">
              <div>
                <label className="block text-[10px] font-black text-slate-500 mb-2 uppercase tracking-[0.2em]">Título da Meta</label>
                <input type="text" required className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 text-white font-medium focus:border-blue-500 outline-none" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})} placeholder="Ex: Pagar seguro automóvel" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 mb-2 uppercase tracking-[0.2em]">Data Limite</label>
                <input type="date" required className="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 text-white font-medium outline-none focus:border-blue-500 transition-colors" value={newTask.dueDate} onChange={e => setNewTask({...newTask, dueDate: e.target.value})} />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
                 {safeCategories.map(cat => (
                   <button key={cat.id} type="button" onClick={() => setNewTask({...newTask, category: cat.id})} className={`shrink-0 px-5 py-3 rounded-2xl text-xs font-bold transition-all ${newTask.category === cat.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'bg-slate-900 text-slate-400 border border-slate-700'}`}>{cat.label}</button>
                 ))}
              </div>
            </div>
            <div className="flex gap-3 pt-6 mt-4 border-t border-slate-700/50">
              <button type="button" onClick={() => setShowAddTask(false)} className="px-6 py-4 bg-slate-900 text-slate-300 font-bold rounded-2xl">Cancelar</button>
              <button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-blue-500/30">Gravar</button>
            </div>
          </form>
        )}
        
        <div className="space-y-3">
          {tasks.length === 0 && !showAddTask && <p className="text-center text-slate-500 text-sm mt-10 font-medium italic">Adicione a sua primeira tarefa no botão +</p>}
          {tasks.map(task => (
            <SwipeableItem 
              key={task.id} 
              onEdit={() => openEditTask(task)} 
              onDeleteRequest={() => setDeletePrompt({ type: 'task', id: task.id, title: task.title })} 
              frontClass={`bg-slate-800 border-slate-700 p-5 flex items-center gap-4`}
            >
              <button onClick={() => setTasks(tasks.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t))} className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all ${task.completed ? 'bg-blue-600 border-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'border-slate-500'}`}>
                {task.completed && <Check className="w-4 h-4 text-white" strokeWidth={3}/>}
              </button>
              <div className="flex-1 min-w-0">
                <h3 className={`font-bold text-sm truncate transition-all ${task.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>{task.title}</h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mt-1 flex items-center gap-2">
                  {new Date(task.dueDate).toLocaleDateString('pt-BR')}
                  <span className="bg-slate-700/50 px-1.5 py-0.5 rounded text-[8px]">{safeCategories.find(c => c.id === task.category)?.label || 'Meta'}</span>
                </p>
              </div>
            </SwipeableItem>
          ))}
        </div>
      </div>
    );
  };

  const renderRoutine = () => {
    const dateStr = selectedDate.toISOString().split('T')[0];
    const safeHabitsList = Array.isArray(habitsList) ? habitsList : INITIAL_HABITS_LIST;
    const dayHabits = habits[dateStr] || {};
    const dayTasks = Array.isArray(dailyTasks[dateStr]) ? dailyTasks[dateStr] : [];

    const totalItems = safeHabitsList.length + dayTasks.length;
    const completedItems = safeHabitsList.filter(h => dayHabits[h.id]).length + dayTasks.filter(t => t.completed).length;
    const progressPercent = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);

    return (
      <div className="space-y-6 animate-in fade-in pb-24 px-6 pt-10">
        <h1 className="text-2xl font-black text-white italic tracking-tighter mb-6">A Minha Rotina</h1>
        
        <div className="flex justify-between bg-slate-800 p-4 rounded-[25px] border border-slate-700 items-center shadow-lg">
          <button onClick={() => setSelectedDate(new Date(selectedDate.setDate(selectedDate.getDate() - 1)))} className="p-2 text-slate-400 hover:text-white bg-slate-900 rounded-xl"><ChevronLeft size={18}/></button>
          <span className="font-black text-blue-400 uppercase tracking-[0.2em] text-[10px]">{selectedDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}</span>
          <button onClick={() => setSelectedDate(new Date(selectedDate.setDate(selectedDate.getDate() + 1)))} className="p-2 text-slate-400 hover:text-white bg-slate-900 rounded-xl"><ChevronRight size={18}/></button>
        </div>

        <div className="bg-slate-800 p-5 rounded-[25px] border border-slate-700 shadow-xl relative overflow-hidden">
          <div className="flex justify-between items-end mb-3 relative z-10">
            <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Progresso do Dia</p><p className="text-sm font-bold text-slate-300 mt-1">{completedItems} de {totalItems} concluídos</p></div>
            <span className="text-3xl font-black font-mono text-blue-400 tracking-tighter">{progressPercent}%</span>
          </div>
          <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden relative z-10">
            <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]" style={{ width: `${progressPercent}%` }}></div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2 ml-2"><CheckCircle2 className="w-4 h-4 text-blue-400" /> Tarefas Rápidas</h2>
          <div className="flex gap-2">
            <input type="text" className="flex-1 bg-slate-800 border border-slate-700 rounded-2xl p-4 text-white focus:border-blue-500 outline-none font-medium" value={newDailyTask} onChange={e => setNewDailyTask(e.target.value)} placeholder="+ Adicionar compromisso..." 
              onKeyPress={(e) => { if(e.key === 'Enter' && newDailyTask){ setDailyTasks(prev => ({...prev, [dateStr]: [...(prev[dateStr]||[]), {id:Date.now(), text:newDailyTask, completed:false}]})); setNewDailyTask(''); } }}
            />
          </div>
          {dayTasks.map(task => (
            <SwipeableItem 
              key={task.id} 
              onEdit={() => setEditPrompt({ type: 'dailyTask', id: task.id, label: task.text, dateStr })} 
              onDeleteRequest={() => setDeletePrompt({ type: 'dailyTask', id: task.id, title: task.text, dateStr })} 
              frontClass="bg-slate-800/80 border-slate-700/80 p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-4 w-full">
                <button onClick={() => setDailyTasks(prev => ({...prev, [dateStr]: prev[dateStr].map(t => t.id === task.id ? {...t, completed: !t.completed} : t)}))} className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center transition-all ${task.completed ? 'bg-blue-600 border-blue-600 shadow-lg' : 'border-slate-500'}`}>{task.completed && <Check size={16} className="text-white" strokeWidth={3}/>}</button>
                <span className={`text-sm font-bold transition-all ${task.completed ? 'text-slate-600 line-through' : 'text-slate-200'}`}>{task.text}</span>
              </div>
            </SwipeableItem>
          ))}
        </div>

        <div className="space-y-3 pt-6 border-t border-slate-800">
          <h2 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2 mb-4"><Activity size={16} className="text-blue-400"/> Hábitos Fixos</h2>
          {safeHabitsList.map(habit => {
            const isDone = !!dayHabits[habit.id];
            return (
              <SwipeableItem 
                key={habit.id} 
                onEdit={() => setEditPrompt({type:'habit', id:habit.id, label:habit.label})} 
                onDeleteRequest={() => setDeletePrompt({type:'habit', id:habit.id, title:habit.label})} 
                frontClass="bg-slate-800 border-slate-700 p-5 rounded-2xl flex items-center shadow-sm"
              >
                <button onClick={() => setHabits(prev => ({...prev, [dateStr]: {...(prev[dateStr]||{}), [habit.id]: !isDone}}))} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center mr-4 transition-all ${isDone ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)] scale-110' : 'border-slate-500 hover:border-slate-400'}`}>{isDone && <Check size={18} className="text-white" strokeWidth={3}/>}</button>
                <span className={`font-bold text-sm transition-all ${isDone ? 'text-slate-600 line-through italic' : 'text-slate-200'}`}>{habit.label}</span>
              </SwipeableItem>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPortfolio = () => (
    <div className="space-y-6 animate-in fade-in pb-24 p-6 pt-10">
      <h1 className="text-2xl font-black text-white italic tracking-tighter">Ativos</h1>
      <div className="grid grid-cols-2 gap-4">
        {safePortfolioCats.map(cat => (
          <div key={cat.id} className="bg-slate-800 p-5 rounded-[25px] border border-slate-700 focus-within:border-blue-500 transition-all shadow-lg">
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.15em] mb-3 block">{cat.label}</label>
            <div className="relative">
              <span className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-600 font-bold">R$</span>
              <input type="text" inputMode="numeric" placeholder="0,00" value={portfolio[cat.id] || ''} onChange={e => setPortfolio(prev => ({ ...prev, [cat.id]: formatCurrencyInput(e.target.value) }))} className="w-full bg-transparent pl-6 text-white font-mono font-bold text-lg outline-none" />
            </div>
          </div>
        ))}
      </div>
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 p-6 rounded-[30px] border border-slate-700 shadow-2xl mt-8 relative overflow-hidden">
        <h3 className="text-sm font-black text-white mb-6 flex items-center gap-2 tracking-widest uppercase"><Activity className="w-4 h-4 text-blue-400"/> Evolução</h3>
        <div className="grid grid-cols-2 gap-4 mb-5">
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
            <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest mb-2">Saldo Anterior</p>
            <div className="relative"><span className="absolute left-0 text-slate-600 font-bold">R$</span><input type="text" inputMode="numeric" placeholder="0,00" value={prevPortfolioBalance} onChange={e => setPrevPortfolioBalance(formatCurrencyInput(e.target.value))} className="w-full bg-transparent pl-6 text-white font-mono font-bold outline-none" /></div>
          </div>
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
            <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest mb-2">Saldo Atual</p>
            <p className="text-base font-mono font-bold text-white pt-0.5">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(currentPortfolioTotal)}</p>
          </div>
        </div>
        <div className={`p-5 rounded-2xl border flex justify-between items-center ${isPortfolioPositive ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20'}`}>
          <p className={`text-[10px] font-black uppercase tracking-widest ${isPortfolioPositive ? 'text-emerald-500' : 'text-red-500'}`}>Diferença</p>
          <p className={`text-xl font-bold font-mono ${isPortfolioPositive ? 'text-emerald-400' : 'text-red-400'}`}>{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', signDisplay: 'always' }).format(portfolioDifference)}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-200 flex justify-center selection:bg-blue-500/30">
      <div className="w-full max-w-md bg-slate-900 relative flex flex-col h-screen overflow-hidden shadow-2xl border-x border-slate-800/50">
        
        {/* CABEÇALHO SUPERIOR */}
        <div className="pt-12 pb-4 px-6 flex justify-between items-center bg-slate-900/90 backdrop-blur-xl sticky top-0 z-50">
          <div className="font-black text-2xl text-white tracking-tighter italic flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/30">
              <span className="text-white text-sm not-italic">P</span>
            </div>
            Full
          </div>
          <button onClick={() => setIsSidebarOpen(true)} className="w-11 h-11 rounded-[14px] bg-slate-800 border border-slate-700 flex items-center justify-center hover:border-blue-500 transition-all shadow-sm active:scale-95">
            <User size={22} className="text-slate-300" />
          </button>
        </div>

        {/* ÁREA DE CONTEÚDO */}
        <main className="flex-1 overflow-y-auto scroll-smooth hide-scrollbar">
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'tasks' && renderTasks()}
          {activeTab === 'routine' && renderRoutine()}
          {activeTab === 'portfolio' && renderPortfolio()}
        </main>

        {/* BARRA DE NAVEGAÇÃO INFERIOR */}
        <nav className="bg-slate-900/95 backdrop-blur-lg border-t border-slate-800 pb-10 pt-3 px-6 flex justify-between items-center absolute bottom-0 w-full z-40 shadow-[0_-20px_40px_rgba(0,0,0,0.5)]">
          {[
            { id: 'dashboard', icon: Home, label: 'Início' },
            { id: 'tasks', icon: CheckSquare, label: 'Metas' },
            { id: 'routine', icon: ListTodo, label: 'Rotina' },
            { id: 'portfolio', icon: Briefcase, label: 'Ativos' },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id)} 
                className={`flex flex-col items-center p-2 rounded-2xl transition-all duration-300 active:scale-90 w-16 ${isActive ? 'text-blue-400' : 'text-slate-500 hover:text-slate-400'}`}
              >
                <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-blue-500/10' : ''}`}>
                  <tab.icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className={`text-[9px] font-black mt-1 uppercase tracking-widest transition-opacity ${isActive ? 'opacity-100' : 'opacity-70'}`}>
                  {tab.label}
                </span>
              </button>
            )
          })}
        </nav>

        {/* MENU LATERAL DE DEFINIÇÕES */}
        {isSidebarOpen && (
          <div className="absolute inset-0 z-[100] flex justify-end">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={() => setIsSidebarOpen(false)}></div>
            <div className="relative w-[280px] h-full bg-slate-950 border-l border-slate-800 p-8 flex flex-col animate-in slide-in-from-right duration-300 shadow-2xl">
              <div className="flex justify-between items-center mb-10">
                 <h2 className="text-xl font-black text-white italic tracking-widest">PERFIL</h2>
                 <button onClick={() => setIsSidebarOpen(false)} className="p-2 bg-slate-800 rounded-xl hover:bg-slate-700 transition-colors"><X size={20}/></button>
              </div>
              
              <button className="flex items-center justify-center gap-3 p-4 rounded-[20px] bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black mb-10 shadow-lg shadow-orange-500/20 active:scale-95 transition-all">
                <Star size={20} fill="white"/> PLANO PREMIUM
              </button>
              
              <div className="space-y-3 flex-1">
                <button className="w-full flex items-center gap-4 p-3 rounded-xl text-slate-300 font-bold hover:bg-slate-800 transition-colors"><User size={20}/> Dados da Conta</button>
                <button className="w-full flex items-center gap-4 p-3 rounded-xl text-slate-300 font-bold hover:bg-slate-800 transition-colors"><CreditCard size={20}/> Faturação</button>
                <button className="w-full flex items-center gap-4 p-3 rounded-xl text-slate-300 font-bold hover:bg-slate-800 transition-colors"><Download size={20}/> Exportar Excel</button>
                <button onClick={() => { setShowIconGen(true); setIsSidebarOpen(false); }} className="w-full flex items-center gap-4 p-3 rounded-xl text-blue-400 font-bold hover:bg-slate-800 transition-colors"><LayoutTemplate size={20}/> Gerar Ícone Apple</button>
              </div>
              
              <button className="flex items-center gap-3 p-4 text-red-400 border-t border-slate-800 mt-auto font-black italic hover:bg-red-400/10 rounded-xl transition-colors"><LogOut size={20}/> TERMINAR SESSÃO</button>
            </div>
          </div>
        )}

        {/* MODAL DE EDIÇÃO SIMPLES */}
        {editPrompt && (
          <div className="absolute inset-0 z-[150] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in">
            <form onSubmit={handleSaveSimpleEdit} className="bg-slate-900 rounded-[30px] p-8 w-full max-w-[320px] border border-slate-700 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-6 text-center tracking-tighter">Editar</h3>
              <input 
                type="text" 
                required 
                autoFocus
                className="w-full bg-slate-800 border border-slate-600 rounded-2xl p-4 text-white font-medium outline-none focus:border-blue-500 transition-colors mb-8" 
                value={editPrompt.label} 
                onChange={(e) => setEditPrompt({...editPrompt, label: e.target.value})} 
              />
              <div className="flex gap-3">
                <button type="button" onClick={() => setEditPrompt(null)} className="flex-1 py-4 rounded-2xl bg-slate-800 font-bold text-white hover:bg-slate-700 transition-colors">Cancelar</button>
                <button type="submit" className="flex-1 py-4 rounded-2xl bg-blue-600 font-bold text-white shadow-lg shadow-blue-500/30 transition-all">Salvar</button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL DE APAGAR */}
        {deletePrompt && (
          <div className="absolute inset-0 z-[150] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in">
            <div className="bg-slate-900 rounded-[30px] p-8 w-full max-w-[320px] border border-slate-700 shadow-2xl">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mb-6 mx-auto">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-black text-white mb-2 text-center tracking-tighter">Confirmar Exclusão</h3>
              <p className="text-slate-400 text-center mb-8 font-medium">Tem a certeza que deseja apagar "<span className="text-white">{deletePrompt.title}</span>"?</p>
              <div className="flex gap-3">
                <button onClick={() => setDeletePrompt(null)} className="flex-1 py-4 rounded-2xl bg-slate-800 font-bold text-white hover:bg-slate-700 transition-colors">Cancelar</button>
                <button onClick={confirmDelete} className="flex-1 py-4 rounded-2xl bg-red-600 font-bold text-white hover:bg-red-500 shadow-lg shadow-red-500/30 transition-all">Apagar</button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL DO ÍCONE GERADO */}
        {showIconGen && (
          <div className="absolute inset-0 z-[200] bg-slate-950 flex flex-col items-center justify-center p-8 animate-in zoom-in">
            <button onClick={() => setShowIconGen(false)} className="absolute top-12 right-12 text-slate-400 hover:text-white transition-all"><X size={35}/></button>
            <p className="text-slate-500 text-center mb-12 text-[10px] font-black uppercase tracking-[0.2em] px-10 leading-loose">Capture este ecrã e guarde o quadrado azul como <br/><span className="text-white font-mono lowercase">apple-touch-icon.png</span></p>
            <div className="w-72 h-72 bg-gradient-to-br from-blue-600 to-blue-900 rounded-[60px] flex items-center justify-center shadow-[0_30px_60px_rgba(0,0,0,0.8)] border border-blue-400/20">
               <span className="text-white text-[140px] font-black italic tracking-tighter drop-shadow-2xl">P</span>
            </div>
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(1); opacity: 0.5; cursor: pointer; }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .animate-in { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.98) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .slide-in-from-right { animation: slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
        @keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }
      `}} />
    </div>
  );
}