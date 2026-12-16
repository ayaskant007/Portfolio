import { useState, useRef } from "react";
import { WindowControls } from "#components";
import WindowWrapper from "#hoc/WindowWrapper";
import useThemeStore from "#store/theme";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  PanelLeft,
  Share,
  RotateCcw,
} from "lucide-react";

const DEFAULT_URL = "https://ayaskant007.is-a.dev/";

const isNestedFrame = () => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

const validateSafeHttpsUrl = (raw) => {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed || trimmed === "about:blank") return null;

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
};

const Safari = () => {
  const isDark = useThemeStore((s) => s.isDark);
  const initialUrl = isNestedFrame() ? "about:blank" : DEFAULT_URL;
  const [url, setUrl] = useState(initialUrl === "about:blank" ? "" : initialUrl);
  const [loadedUrl, setLoadedUrl] = useState(initialUrl);
  const [urlError, setUrlError] = useState("");
  const [tabs, setTabs] = useState([
    { id: 1, title: "Portfolio", url: initialUrl },
  ]);
  const [activeTab, setActiveTab] = useState(1);
  const iframeRef = useRef(null);

  const handleNavigate = (e) => {
    e.preventDefault();
    const safeUrl = validateSafeHttpsUrl(url);
    if (!safeUrl) {
      setUrlError("Only valid HTTPS URLs are allowed.");
      return;
    }

    setUrlError("");
    setUrl(safeUrl);
    setLoadedUrl(safeUrl);
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab
          ? { ...t, url: safeUrl, title: new URL(safeUrl).hostname }
          : t,
      ),
    );
  };

  const addTab = () => {
    const newId = Math.max(...tabs.map((t) => t.id)) + 1;
    const newTab = {
      id: newId,
      title: "New Tab",
      url: "about:blank",
    };
    setTabs([...tabs, newTab]);
    setActiveTab(newId);
    setUrl("");
    setUrlError("");
    setLoadedUrl("about:blank");
  };

  const closeTab = (id) => {
    if (tabs.length <= 1) return;
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTab === id) {
      const nextTab = remaining[0];
      const safeNextUrl =
        nextTab.url === "about:blank"
          ? "about:blank"
          : validateSafeHttpsUrl(nextTab.url) || "about:blank";
      setActiveTab(nextTab.id);
      setUrl(safeNextUrl === "about:blank" ? "" : safeNextUrl);
      setUrlError("");
      setLoadedUrl(safeNextUrl);
    }
  };

  const switchTab = (tab) => {
    const safeTabUrl =
      tab.url === "about:blank"
        ? "about:blank"
        : validateSafeHttpsUrl(tab.url) || "about:blank";
    setActiveTab(tab.id);
    setUrl(safeTabUrl === "about:blank" ? "" : safeTabUrl);
    setUrlError("");
    setLoadedUrl(safeTabUrl);
  };

  const glassToolbar = {
    background: isDark
      ? "rgba(40, 40, 40, 0.85)"
      : "rgba(246, 246, 246, 0.9)",
    backdropFilter: "blur(20px)",
    borderBottom: isDark
      ? "1px solid rgba(255,255,255,0.06)"
      : "1px solid rgba(0,0,0,0.08)",
  };

  return (
    <div className="flex flex-col h-full w-full h-[65vh] min-h-[400px]">
      {/* Toolbar */}
      <div id="window-header" style={glassToolbar}>
        <WindowControls target="safari" />

        <PanelLeft className="ml-8 icon" size={16} />

        <div className="flex items-center gap-1 ml-4">
          <button className="p-1 rounded hover:bg-black/5">
            <ChevronLeft size={16} className="text-gray-400" />
          </button>
          <button className="p-1 rounded hover:bg-black/5">
            <ChevronRight size={16} className="text-gray-400" />
          </button>
        </div>

        <form
          onSubmit={handleNavigate}
          className="flex-1 flex items-center justify-center mx-4"
        >
          <div
            className="flex items-center gap-2 w-2/3 rounded-lg px-3 py-1.5"
            style={{
              background: isDark
                ? "rgba(255,255,255,0.08)"
                : "rgba(0,0,0,0.04)",
              border: isDark
                ? "1px solid rgba(255,255,255,0.1)"
                : "1px solid rgba(0,0,0,0.08)",
            }}
          >
            <Lock size={12} className="text-gray-400 flex-shrink-0" />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Search or enter website name"
              className={`flex-1 bg-transparent outline-none text-sm ${isDark
                  ? "text-white placeholder:text-white/30"
                  : "text-gray-800 placeholder:text-gray-400"
                }`}
            />
          </div>
        </form>

        <div className="flex items-center gap-3">
          <Share size={16} className="text-gray-400 cursor-pointer" />
          <button onClick={addTab}>
            <Plus size={16} className="text-gray-400 cursor-pointer" />
          </button>
        </div>
      </div>

      {tabs.length > 1 && (
        <div
          className="flex items-center px-2 py-1 gap-1 overflow-x-auto"
          style={{
            background: isDark
              ? "rgba(35, 35, 35, 0.9)"
              : "rgba(240, 240, 240, 0.9)",
          }}
        >
          {tabs.map((tab) => (
            <div
              key={tab.id}
              onClick={() => switchTab(tab)}
              className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs cursor-pointer transition-all max-w-[180px] ${activeTab === tab.id
                  ? isDark
                    ? "bg-white/10 text-white"
                    : "bg-white text-gray-800 shadow-sm"
                  : isDark
                    ? "text-white/50 hover:bg-white/5"
                    : "text-gray-500 hover:bg-black/5"
                }`}
            >
              <span className="truncate">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className="text-gray-400 hover:text-gray-600 ml-1"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 bg-white relative">
        {urlError ? (
          <div
            className={`h-full flex flex-col items-center justify-center px-6 text-center ${isDark ? "bg-neutral-900" : "bg-gray-50"}`}
          >
            <p className="text-sm font-medium text-red-500">{urlError}</p>
            <p
              className={`text-xs mt-1 ${isDark ? "text-white/40" : "text-gray-400"}`}
            >
              Enter a secure https:// address to continue.
            </p>
          </div>
        ) : loadedUrl === "about:blank" ? (
          <div
            className={`h-full flex flex-col items-center justify-center ${isDark ? "bg-neutral-900" : "bg-gray-50"}`}
          >
            <p
              className={`text-lg font-medium ${isDark ? "text-white/40" : "text-gray-400"}`}
            >
              New Tab
            </p>
            <p
              className={`text-sm mt-1 ${isDark ? "text-white/20" : "text-gray-300"}`}
            >
              Type a URL above to browse
            </p>
          </div>
        ) : (() => {
          const isSameOrigin = (() => {
            try {
              return new URL(loadedUrl).origin === window.location.origin;
            } catch {
              return false;
            }
          })();

          return (
            <iframe
              ref={iframeRef}
              src={loadedUrl}
              title="Safari Browser"
              className="w-full h-full border-0 absolute inset-0"
              referrerPolicy="no-referrer"
              sandbox={
                isSameOrigin
                  ? undefined
                  : "allow-scripts allow-forms allow-popups"
              }
            />
          );
        })()}
      </div>
    </div>
  );
};

const SafariWindow = WindowWrapper(Safari, "safari");

export default SafariWindow;
