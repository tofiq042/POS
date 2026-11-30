import React, { useState } from 'react';
import { X, Copy, Check, Terminal, FileCode, Layers, Cpu, ShieldAlert, Laptop, BookOpen } from 'lucide-react';

interface ElectronGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ElectronGuideModal: React.FC<ElectronGuideModalProps> = ({ isOpen, onClose }) => {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'architecture' | 'main' | 'preload' | 'package' | 'build'>('architecture');

  if (!isOpen) return null;

  const copyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const mainTsCode = `import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';

let mainWindow: BrowserWindow | null = null;

const DATA_FILE_PATH = path.join(app.getPath('userData'), 'batchelors_cafe_records.json');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Batchelors Cafe - Cash & Balance Manager',
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// IPC Storage Handlers for Local JSON Persistence
ipcMain.handle('read-records', async () => {
  try {
    if (!fs.existsSync(DATA_FILE_PATH)) {
      return {};
    }
    const raw = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read data file:', err);
    return {};
  }
});

ipcMain.handle('write-records', async (_, records) => {
  try {
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(records, null, 2), 'utf-8');
    return { success: true };
  } catch (err) {
    console.error('Failed to write data file:', err);
    return { success: false, error: String(err) };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});`;

  const preloadTsCode = `import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  readRecords: () => ipcRenderer.invoke('read-records'),
  writeRecords: (records: any) => ipcRenderer.invoke('write-records', records),
});`;

  const packageJsonCode = `{
  "name": "batchelors-cafe-desktop",
  "version": "1.0.0",
  "description": "Windows Desktop Cash & Expense Manager for Batchelors Cafe",
  "main": "dist-electron/main.js",
  "scripts": {
    "dev": "vite",
    "dev:electron": "concurrently \\"vite\\" \\"wait-on http://localhost:3000 && electron .\\"",
    "build": "tsc && vite build",
    "build:electron": "npm run build && electron-builder --win --x64"
  },
  "dependencies": {
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.1.8",
    "concurrently": "^9.1.0",
    "wait-on": "^8.0.1",
    "typescript": "~5.8.2",
    "vite": "^6.2.3"
  },
  "build": {
    "appId": "com.batchelorscafe.app",
    "productName": "Batchelors Cafe Manager",
    "win": {
      "target": ["nsis", "portable"],
      "icon": "assets/icon.ico"
    }
  }
}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Laptop className="w-5 h-5" />
            </span>
            <h2 className="text-base font-bold text-slate-900">
              Windows Desktop Stack Architecture & Native Build Code
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-2 bg-slate-100/80 border-b border-slate-200 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveTab('architecture')}
            className={`px-3 py-2 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'architecture' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Architecture & Scope</span>
          </button>

          <button
            onClick={() => setActiveTab('main')}
            className={`px-3 py-2 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'main' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>electron/main.ts</span>
          </button>

          <button
            onClick={() => setActiveTab('preload')}
            className={`px-3 py-2 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'preload' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>electron/preload.ts</span>
          </button>

          <button
            onClick={() => setActiveTab('package')}
            className={`px-3 py-2 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'package' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>package.json</span>
          </button>

          <button
            onClick={() => setActiveTab('build')}
            className={`px-3 py-2 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'build' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Build Instructions</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700 flex-1">
          {activeTab === 'architecture' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-sm font-bold text-indigo-900">Justification of Technology Stack</h3>
                <p className="leading-relaxed text-slate-700">
                  <strong>Electron + React 19 + TypeScript + Vite</strong> is selected for Batchelors Cafe because it combines:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-600 font-medium">
                  <li><strong>Rapid Cross-Platform GUI Development:</strong> Ultra-fast responsive UI iteration using Tailwind CSS.</li>
                  <li><strong>Native File System Access:</strong> Direct reading and writing of per-date JSON file storage on Windows <code className="text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded font-mono">%APPDATA%/batchelors_cafe_records.json</code>.</li>
                  <li><strong>Standalone Packaging:</strong> Direct compilation into portable <code className="text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded font-mono">.exe</code> installers via <code className="text-emerald-700 font-mono">electron-builder</code>.</li>
                </ul>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Data Model Schema (DateRecord)</h3>
                <pre className="bg-slate-900 p-4 rounded-xl border border-slate-800 font-mono text-emerald-400 overflow-x-auto text-[11px]">
{`interface ExpenseItem {
  id: string;
  name: string;
  category: string;
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  time: string;
  notes?: string;
}

interface DateRecord {
  date: string; // "YYYY-MM-DD"
  openingCash: number;
  openingUpi: number;
  openingSaved: boolean; // True once opening is locked
  salesCash: number;
  salesUpi: number;
  expenses: ExpenseItem[];
  isFinalSaved: boolean; // True once day is closed
  createdAt: string;
  updatedAt: string;
  notes?: string;
}`}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'main' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-mono text-indigo-700 font-bold">electron/main.ts</span>
                <button
                  onClick={() => copyCode(mainTsCode, 'main')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs flex items-center gap-1 font-semibold border border-slate-200 cursor-pointer"
                >
                  {copiedSection === 'main' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                  <span>{copiedSection === 'main' ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="bg-slate-900 p-4 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-200 overflow-x-auto max-h-[350px]">
                {mainTsCode}
              </pre>
            </div>
          )}

          {activeTab === 'preload' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-mono text-indigo-700 font-bold">electron/preload.ts</span>
                <button
                  onClick={() => copyCode(preloadTsCode, 'preload')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs flex items-center gap-1 font-semibold border border-slate-200 cursor-pointer"
                >
                  {copiedSection === 'preload' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                  <span>{copiedSection === 'preload' ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="bg-slate-900 p-4 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-200 overflow-x-auto">
                {preloadTsCode}
              </pre>
            </div>
          )}

          {activeTab === 'package' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-mono text-indigo-700 font-bold">package.json</span>
                <button
                  onClick={() => copyCode(packageJsonCode, 'pkg')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs flex items-center gap-1 font-semibold border border-slate-200 cursor-pointer"
                >
                  {copiedSection === 'pkg' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                  <span>{copiedSection === 'pkg' ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="bg-slate-900 p-4 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-200 overflow-x-auto">
                {packageJsonCode}
              </pre>
            </div>
          )}

          {activeTab === 'build' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm">Step-by-Step Commands to Run & Build Native Windows Executable</h3>
              
              <div className="space-y-2">
                <p className="text-slate-700 font-medium">1. Install Electron dependencies in terminal:</p>
                <div className="bg-slate-900 p-3 rounded-xl font-mono text-emerald-400 border border-slate-800">
                  npm install -D electron electron-builder concurrently wait-on
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-slate-700 font-medium">2. Run in Development Mode with live reload:</p>
                <div className="bg-slate-900 p-3 rounded-xl font-mono text-amber-300 border border-slate-800">
                  npm run dev:electron
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-slate-700 font-medium">3. Compile standalone Windows <code className="text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded font-mono">.exe</code> installer:</p>
                <div className="bg-slate-900 p-3 rounded-xl font-mono text-blue-300 border border-slate-800">
                  npm run build:electron
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  The generated installer will be located in <code className="text-slate-800 font-bold">dist/Batchelors Cafe Manager Setup 1.0.0.exe</code>.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-xs cursor-pointer"
          >
            Close Guide
          </button>
        </div>

      </div>
    </div>
  );
};
