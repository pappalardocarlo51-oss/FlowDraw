#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashMap;
use std::env;
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};

use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::{Icon, ResizeDirection, Theme, WindowBuilder},
};
use wry::{
    http::{header::CONTENT_TYPE, Response, StatusCode},
    WebContext, WebViewBuilder,
};

#[cfg(target_os = "windows")]
use wry::WebViewBuilderExtWindows;

// Embedded app assets compiled directly inside FlowDraw.exe (zero loose files required)
const ASSET_INDEX_HTML: &[u8] = include_bytes!("../../index.html");
const ASSET_STYLES_CSS: &[u8] = include_bytes!("../../styles.css");
const ASSET_APP_JS: &[u8] = include_bytes!("../../app.js");
const ASSET_COLLAB_JS: &[u8] = include_bytes!("../../collab.js");
const ASSET_CODEGEN_JS: &[u8] = include_bytes!("../../codegen.js");
const ASSET_SIMULATOR_JS: &[u8] = include_bytes!("../../simulator.js");
const ASSET_CHECKER_JS: &[u8] = include_bytes!("../../checker.js");
const ASSET_SETTINGS_JS: &[u8] = include_bytes!("../../settings.js");
const ASSET_EXAMPLES_JS: &[u8] = include_bytes!("../../examples.js");
const ASSET_SRC_I18N_JS: &[u8] = include_bytes!("../../src/i18n.js");
const ASSET_SRC_STATE_JS: &[u8] = include_bytes!("../../src/state.js");
const ASSET_SRC_ROUTER_JS: &[u8] = include_bytes!("../../src/router.js");
const ASSET_SRC_RENDERER_JS: &[u8] = include_bytes!("../../src/renderer.js");
const ASSET_SRC_INTERACTIONS_JS: &[u8] = include_bytes!("../../src/interactions.js");
const ASSET_SRC_CODEPANE_JS: &[u8] = include_bytes!("../../src/codepane.js");
const ASSET_SRC_SIMULATOR_UI_JS: &[u8] = include_bytes!("../../src/simulator-ui.js");
const ASSET_SRC_PRESENT_JS: &[u8] = include_bytes!("../../src/present.js");
const ASSET_SRC_HOME_JS: &[u8] = include_bytes!("../../src/home.js");
const ASSET_SRC_COMMANDS_JS: &[u8] = include_bytes!("../../src/commands.js");

enum AppCommand {
    SetTitle(String),
    SetTheme(Option<Theme>),
    ShowWindow,
    Minimize,
    Maximize,
    DragWindow,
    ResizeWindow(ResizeDirection),
    CloseWindow,
    UpdateError(String),
    PublishDone(bool, String),
    FileSaved(String, String),
    LanServerStatus(bool, String, u16),
}

fn user_projects_workspace_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(profile) = env::var("USERPROFILE") {
        let docs = PathBuf::from(&profile).join("Documents");
        if docs.is_dir() {
            return docs.join("FlowDraw_Progetti");
        }
        let doc_it = PathBuf::from(&profile).join("Documenti");
        if doc_it.is_dir() {
            return doc_it.join("FlowDraw_Progetti");
        }
    }
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            return dir.join("FlowDraw_Progetti");
        }
    }
    app_data_root().join("FlowDraw_Progetti")
}

fn sanitize_folder_name(raw: &str) -> String {
    let s: String = raw
        .trim()
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ if c.is_control() => '_',
            _ => c,
        })
        .take(64)
        .collect();
    let trimmed = s.trim().trim_matches('.').to_string();
    if trimmed.is_empty() { "Progetto".to_string() } else { trimmed }
}

fn app_data_root() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(base) = env::var("LOCALAPPDATA") {
        return PathBuf::from(base).join("FlowDraw");
    }
    if let Ok(home) = env::var("HOME") {
        return PathBuf::from(home).join(".flowdraw");
    }
    env::temp_dir().join("FlowDraw")
}

fn user_downloads_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    if let Ok(profile) = env::var("USERPROFILE") {
        let dl = PathBuf::from(profile).join("Downloads");
        if dl.is_dir() {
            return dl;
        }
    }
    if let Ok(home) = env::var("HOME") {
        let dl = PathBuf::from(home).join("Downloads");
        if dl.is_dir() {
            return dl;
        }
    }
    app_data_root().join("exports")
}

/// Crisp 64x64 FlowDraw vector icon rendered into RGBA
fn build_app_icon() -> Option<Icon> {
    const S: usize = 64;
    let mut rgba = vec![0u8; S * S * 4];
    let blend = |buf: &mut [u8], x: usize, y: usize, r: u8, g: u8, b: u8, a: u8| {
        if x >= S || y >= S || a == 0 {
            return;
        }
        let idx = (y * S + x) * 4;
        if a == 255 {
            buf[idx] = r;
            buf[idx + 1] = g;
            buf[idx + 2] = b;
            buf[idx + 3] = 255;
        } else {
            let af = a as f32 / 255.0;
            let inv = 1.0 - af;
            buf[idx] = (r as f32 * af + buf[idx] as f32 * inv) as u8;
            buf[idx + 1] = (g as f32 * af + buf[idx + 1] as f32 * inv) as u8;
            buf[idx + 2] = (b as f32 * af + buf[idx + 2] as f32 * inv) as u8;
            buf[idx + 3] = ((a as f32) + (buf[idx + 3] as f32) * inv).min(255.0) as u8;
        }
    };

    for y in 0..S {
        for x in 0..S {
            let fx = x as f32 + 0.5;
            let fy = y as f32 + 0.5;
            let dx = (fx - 32.0).abs() - 18.0;
            let dy = (fy - 32.0).abs() - 18.0;
            let dist = dx.max(0.0).hypot(dy.max(0.0)) + dx.max(dy).min(0.0) - 12.0;
            if dist <= 0.5 {
                let t = ((fx + fy) / 128.0).clamp(0.0, 1.0);
                let r = (79.0 * (1.0 - t) + 14.0 * t) as u8;
                let g = (70.0 * (1.0 - t) + 165.0 * t) as u8;
                let b = (229.0 * (1.0 - t) + 233.0 * t) as u8;
                let alpha = ((0.5 - dist).clamp(0.0, 1.0) * 255.0) as u8;
                blend(&mut rgba, x, y, r, g, b, alpha);
            }
            if (x >= 29 && x <= 34 && y >= 22 && y <= 44) || (y >= 30 && y <= 33 && x >= 22 && x <= 42) {
                blend(&mut rgba, x, y, 224, 242, 254, 210);
            }
            if x >= 19 && x <= 44 && y >= 13 && y <= 23 {
                blend(&mut rgba, x, y, 255, 255, 255, 255);
            }
            if (fx - 32.0).abs() + (fy - 33.0).abs() <= 9.5 {
                blend(&mut rgba, x, y, 253, 224, 71, 255);
            }
            if x >= 21 && x <= 42 && y >= 44 && y <= 52 {
                blend(&mut rgba, x, y, 110, 231, 183, 255);
            }
        }
    }
    Icon::from_rgba(rgba, S as u32, S as u32).ok()
}

fn serve_embedded_asset(path: &str) -> Response<std::borrow::Cow<'static, [u8]>> {
    let rel = path.trim_start_matches('/');
    let (mime, bytes): (&str, &'static [u8]) = match rel {
        "" | "index.html" => ("text/html; charset=utf-8", ASSET_INDEX_HTML),
        "styles.css" => ("text/css; charset=utf-8", ASSET_STYLES_CSS),
        "app.js" => ("application/javascript; charset=utf-8", ASSET_APP_JS),
        "collab.js" => ("application/javascript; charset=utf-8", ASSET_COLLAB_JS),
        "codegen.js" => ("application/javascript; charset=utf-8", ASSET_CODEGEN_JS),
        "simulator.js" => ("application/javascript; charset=utf-8", ASSET_SIMULATOR_JS),
        "checker.js" => ("application/javascript; charset=utf-8", ASSET_CHECKER_JS),
        "settings.js" => ("application/javascript; charset=utf-8", ASSET_SETTINGS_JS),
        "examples.js" => ("application/javascript; charset=utf-8", ASSET_EXAMPLES_JS),
        "src/i18n.js" => ("application/javascript; charset=utf-8", ASSET_SRC_I18N_JS),
        "src/state.js" => ("application/javascript; charset=utf-8", ASSET_SRC_STATE_JS),
        "src/router.js" => ("application/javascript; charset=utf-8", ASSET_SRC_ROUTER_JS),
        "src/renderer.js" => ("application/javascript; charset=utf-8", ASSET_SRC_RENDERER_JS),
        "src/interactions.js" => ("application/javascript; charset=utf-8", ASSET_SRC_INTERACTIONS_JS),
        "src/codepane.js" => ("application/javascript; charset=utf-8", ASSET_SRC_CODEPANE_JS),
        "src/simulator-ui.js" => ("application/javascript; charset=utf-8", ASSET_SRC_SIMULATOR_UI_JS),
        "src/present.js" => ("application/javascript; charset=utf-8", ASSET_SRC_PRESENT_JS),
        "src/home.js" => ("application/javascript; charset=utf-8", ASSET_SRC_HOME_JS),
        "src/commands.js" => ("application/javascript; charset=utf-8", ASSET_SRC_COMMANDS_JS),
        _ => {
            return Response::builder()
                .status(StatusCode::NOT_FOUND)
                .header(CONTENT_TYPE, "text/plain")
                .body(std::borrow::Cow::Borrowed(&b"Not Found"[..]))
                .unwrap();
        }
    };

    Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, mime)
        .body(std::borrow::Cow::Borrowed(bytes))
        .unwrap()
}

/// Safe top-level JSON value extractor (handles nested braces/brackets, escaped quotes & arbitrary key order)
fn json_extract_raw<'a>(src: &'a str, key: &str) -> Option<&'a str> {
    let b = src.as_bytes();
    let mut i = 0;
    while i < b.len() && b[i].is_ascii_whitespace() {
        i += 1;
    }
    if i >= b.len() || b[i] != b'{' {
        return None;
    }
    i += 1;
    let mut depth = 1usize;
    let mut val_start = None;

    while i < b.len() {
        match b[i] {
            b'"' => {
                let s0 = i + 1;
                i += 1;
                while i < b.len() {
                    if b[i] == b'\\' {
                        i += 2;
                        continue;
                    }
                    if b[i] == b'"' {
                        break;
                    }
                    i += 1;
                }
                let s1 = i;
                i += 1;
                if depth == 1 {
                    let mut j = i;
                    while j < b.len() && b[j].is_ascii_whitespace() {
                        j += 1;
                    }
                    if j < b.len() && b[j] == b':' && &src[s0..s1] == key {
                        j += 1;
                        while j < b.len() && b[j].is_ascii_whitespace() {
                            j += 1;
                        }
                        val_start = Some(j);
                        break;
                    }
                }
            }
            b'{' | b'[' => {
                depth += 1;
                i += 1;
            }
            b'}' | b']' => {
                depth = depth.saturating_sub(1);
                i += 1;
            }
            _ => i += 1,
        }
    }

    let start = val_start?;
    if start >= b.len() {
        return None;
    }
    match b[start] {
        b'"' => {
            let mut k = start + 1;
            while k < b.len() {
                if b[k] == b'\\' {
                    k += 2;
                    continue;
                }
                if b[k] == b'"' {
                    return Some(&src[start..=k]);
                }
                k += 1;
            }
            None
        }
        b'{' | b'[' => {
            let mut k = start;
            let mut d = 0usize;
            let mut in_str = false;
            while k < b.len() {
                if in_str {
                    if b[k] == b'\\' {
                        k += 2;
                        continue;
                    }
                    if b[k] == b'"' {
                        in_str = false;
                    }
                } else {
                    match b[k] {
                        b'"' => in_str = true,
                        b'{' | b'[' => d += 1,
                        b'}' | b']' => {
                            d -= 1;
                            if d == 0 {
                                return Some(&src[start..=k]);
                            }
                        }
                        _ => {}
                    }
                }
                k += 1;
            }
            None
        }
        _ => {
            let mut k = start;
            while k < b.len() && !matches!(b[k], b',' | b'}' | b']' | b' ' | b'\t' | b'\r' | b'\n') {
                k += 1;
            }
            Some(&src[start..k])
        }
    }
}

fn json_get_str(src: &str, key: &str) -> Option<String> {
    let raw = json_extract_raw(src, key)?;
    if !raw.starts_with('"') || !raw.ends_with('"') || raw.len() < 2 {
        return None;
    }
    let mut out = String::new();
    let mut chars = raw[1..raw.len() - 1].chars();
    while let Some(c) = chars.next() {
        if c == '\\' {
            match chars.next() {
                Some('"') => out.push('"'),
                Some('\\') => out.push('\\'),
                Some('n') => out.push('\n'),
                Some('r') => out.push('\r'),
                Some('t') => out.push('\t'),
                Some('u') => {
                    let hex: String = chars.by_ref().take(4).collect();
                    if let Ok(code) = u32::from_str_radix(&hex, 16) {
                        if let Some(uc) = char::from_u32(code) {
                            out.push(uc);
                        }
                    }
                }
                Some(o) => out.push(o),
                None => break,
            }
        } else {
            out.push(c);
        }
    }
    Some(out)
}

fn sanitize_id(raw: &str) -> String {
    let s: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect();
    if s.is_empty() { "project".to_string() } else { s }
}

/// Read persisted `.flowdraw` projects from disk and build a tiny hydration script for startup
fn build_projects_hydration_script(projects_dir: &Path) -> String {
    let mut items = Vec::new();
    if let Ok(entries) = fs::read_dir(projects_dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.extension().and_then(|e| e.to_str()) == Some("flowdraw") {
                if let Ok(raw) = fs::read_to_string(&p) {
                    let t = raw.trim();
                    if t.starts_with('{') && t.ends_with('}') {
                        items.push(t.to_string());
                    }
                }
            }
        }
    }
    if items.is_empty() {
        return String::new();
    }
    format!(
        "window.addEventListener('DOMContentLoaded',function(){{try{{if(window.__hydrateNativeProjects)window.__hydrateNativeProjects([{}]);}}catch(_){{}}}});",
        items.join(",")
    )
}

/// Download, verify (size + PE 'MZ' header), and atomically swap FlowDraw.exe with automatic rollback.
/// Never touches %LOCALAPPDATA%\FlowDraw\projects or profile.
#[cfg(target_os = "windows")]
fn run_safe_self_update(url: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let valid_host = url.starts_with("https://github.com/")
        || url.starts_with("https://objects.githubusercontent.com/");
    if !valid_host {
        return Err("URL aggiornamento non valido".to_string());
    }

    let cur_exe = env::current_exe().map_err(|_| "Percorso eseguibile non trovato".to_string())?;
    let tmp_dir = env::temp_dir();
    let new_exe = tmp_dir.join("FlowDraw_update.exe.new");
    let _ = fs::remove_file(&new_exe);

    let status = Command::new("curl.exe")
        .args(["-fsSL", "--retry", "2", "--connect-timeout", "15", "-o"])
        .arg(&new_exe)
        .arg(url)
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .map_err(|_| "Impossibile avviare il download".to_string())?;

    if !status.success() {
        let _ = fs::remove_file(&new_exe);
        return Err("Download aggiornamento fallito".to_string());
    }

    // Integrity check: minimum size >= 500 KB and valid Windows PE header ('MZ')
    let meta = fs::metadata(&new_exe).map_err(|_| "File scaricato non leggibile".to_string())?;
    if meta.len() < 500_000 {
        let _ = fs::remove_file(&new_exe);
        return Err("File scaricato incompleto o non valido".to_string());
    }
    let mut header = [0u8; 2];
    let ok_mz = fs::File::open(&new_exe)
        .and_then(|mut f| f.read_exact(&mut header))
        .is_ok()
        && &header == b"MZ";
    if !ok_mz {
        let _ = fs::remove_file(&new_exe);
        return Err("File scaricato non è un eseguibile valido".to_string());
    }

    let pid = std::process::id();
    let cur_str = cur_exe.to_string_lossy();
    let new_str = new_exe.to_string_lossy();
    let bak_str = format!("{cur_str}.bak");
    let bat_path = tmp_dir.join("flowdraw_updater.cmd");

    let script = format!(
        "@echo off\r\n\
         setlocal\r\n\
         set \"CUR={cur_str}\"\r\n\
         set \"NEW={new_str}\"\r\n\
         set \"BAK={bak_str}\"\r\n\
         for /L %%i in (1,1,30) do (\r\n\
           tasklist /FI \"PID eq {pid}\" 2>NUL | find \"{pid}\" >NUL\r\n\
           if errorlevel 1 goto swap\r\n\
           ping -n 2 127.0.0.1 >NUL\r\n\
         )\r\n\
         :swap\r\n\
         if exist \"%BAK%\" del /F /Q \"%BAK%\" >NUL 2>&1\r\n\
         move /Y \"%CUR%\" \"%BAK%\" >NUL 2>&1\r\n\
         if errorlevel 1 goto fail\r\n\
         move /Y \"%NEW%\" \"%CUR%\" >NUL 2>&1\r\n\
         if errorlevel 1 (\r\n\
           move /Y \"%BAK%\" \"%CUR%\" >NUL 2>&1\r\n\
           goto fail\r\n\
         )\r\n\
         if exist \"%BAK%\" del /F /Q \"%BAK%\" >NUL 2>&1\r\n\
         start \"\" \"%CUR%\"\r\n\
         del /F /Q \"%~f0\" >NUL 2>&1\r\n\
         exit /b 0\r\n\
         :fail\r\n\
         if exist \"%NEW%\" del /F /Q \"%NEW%\" >NUL 2>&1\r\n\
         start \"\" \"%CUR%\"\r\n\
         del /F /Q \"%~f0\" >NUL 2>&1\r\n\
         exit /b 1\r\n"
    );

    fs::write(&bat_path, script).map_err(|_| "Impossibile preparare l'aggiornamento".to_string())?;

    Command::new("cmd.exe")
        .args(["/C"])
        .arg(&bat_path)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|_| "Impossibile avviare il riavvio".to_string())?;

    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn run_safe_self_update(_url: &str) -> Result<(), String> {
    Err("Aggiornamento automatico disponibile solo su Windows".to_string())
}

fn find_owner_publish_script() -> Option<PathBuf> {
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            let p = dir.join("pubblica.ps1");
            if p.is_file() {
                return Some(p);
            }
        }
    }
    if let Ok(cwd) = env::current_dir() {
        let p = cwd.join("pubblica.ps1");
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

fn find_school_config_json() -> Option<String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("flowdraw-school.json"));
        }
    }
    if let Ok(cwd) = env::current_dir() {
        candidates.push(cwd.join("flowdraw-school.json"));
    }
    for p in candidates {
        if p.is_file() {
            if let Ok(raw) = fs::read_to_string(&p) {
                let trimmed = raw.trim();
                if trimmed.starts_with('{') && trimmed.ends_with('}') && trimmed.len() <= 32768 {
                    return Some(trimmed.to_string());
                }
            }
        }
    }
    None
}

fn main() -> wry::Result<()> {
    // Keep GPU compositor enabled for native 120/144/240Hz smoothness while trimming unused Chromium services
    #[cfg(target_os = "windows")]
    if env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
        env::set_var(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            "--disable-extensions --disable-background-networking --disable-sync --disable-translate --disable-component-update --disable-domain-reliability --disable-default-apps --disable-breakpad --disable-crash-reporter --disable-speech-api --disable-logging --no-pings --renderer-process-limit=1 --disk-cache-size=1048576 --media-cache-size=1048576 --js-flags=--max-old-space-size=128 --disable-features=msEdgeSpellcheck,Translate,OptimizationHints,MediaRouter,CalculateNativeWinOcclusion,AutofillServerCommunication,InterestFeedContentSuggestions",
        );
    }

    let data_root = app_data_root();
    let webview_profile = data_root.join("profile");
    let projects_dir = data_root.join("projects");
    let school_lock_path = data_root.join("school_lock.json");
    let school_lock_ipc = school_lock_path.clone();
    let settings_path = data_root.join("settings.json");
    let settings_ipc = settings_path.clone();
    let workspace_projects_dir = user_projects_workspace_dir();
    let downloads_dir = user_downloads_dir();
    let _ = fs::create_dir_all(&webview_profile);
    let _ = fs::create_dir_all(&projects_dir);
    let _ = fs::create_dir_all(&workspace_projects_dir);

    let event_loop = EventLoopBuilder::<AppCommand>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let mut win_builder = WindowBuilder::new()
        .with_title("FlowDraw")
        .with_decorations(false)
        .with_visible(false)
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(860.0, 580.0));

    if let Some(icon) = build_app_icon() {
        win_builder = win_builder.with_window_icon(Some(icon));
    }

    let window = win_builder.build(&event_loop).expect("Impossibile creare finestra FlowDraw");

    let mut web_context = WebContext::new(Some(webview_profile));
    let projects_for_ipc = projects_dir.clone();
    let workspace_for_ipc = workspace_projects_dir.clone();
    let owner_script = find_owner_publish_script();
    let owner_script_ipc = owner_script.clone();
    let mut hydrate_js = build_projects_hydration_script(&projects_dir);
    if owner_script.is_some() {
        hydrate_js.push_str("window.__isDevOwner=true;");
    }
    if let Some(school_json) = find_school_config_json() {
        hydrate_js.push_str("window.__schoolConfigFile=");
        hydrate_js.push_str(&school_json);
        hydrate_js.push(';');
    }
    if settings_path.is_file() {
        if let Ok(raw) = fs::read_to_string(&settings_path) {
            let trimmed = raw.trim();
            if trimmed.starts_with('{') && trimmed.ends_with('}') && trimmed.len() <= 32768 {
                hydrate_js.push_str("window.__savedSettingsFile=");
                hydrate_js.push_str(trimmed);
                hydrate_js.push(';');
            }
        }
    }
    if school_lock_path.is_file() {
        if let Ok(raw) = fs::read_to_string(&school_lock_path) {
            let trimmed = raw.trim();
            if trimmed.starts_with('{') && trimmed.ends_with('}') && trimmed.len() <= 16384 {
                hydrate_js.push_str("window.__schoolLockFile=");
                hydrate_js.push_str(trimmed);
                hydrate_js.push(';');
            }
        }
    }

    let lan_running_ipc = Arc::new(AtomicBool::new(false));

    let mut builder = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_custom_protocol("flowdraw".into(), |_webview_id, request| {
            serve_embedded_asset(request.uri().path())
        })
        .with_download_started_handler(move |_url, dest| {
            if let Some(name) = dest.file_name() {
                let _ = fs::create_dir_all(&downloads_dir);
                *dest = downloads_dir.join(name);
            }
            true
        })
        .with_ipc_handler(move |req| {
            let body = req.body();
            match json_get_str(body, "cmd").as_deref() {
                Some("set_title") => {
                    if let Some(title) = json_get_str(body, "title") {
                        let _ = proxy.send_event(AppCommand::SetTitle(title));
                    }
                }
                Some("set_theme") => {
                    let theme = match json_get_str(body, "theme").as_deref() {
                        Some("dark") => Some(Theme::Dark),
                        Some("light") => Some(Theme::Light),
                        _ => None,
                    };
                    let _ = proxy.send_event(AppCommand::SetTheme(theme));
                }
                Some("save_project") => {
                    if let (Some(id), Some(doc_raw)) = (json_get_str(body, "id"), json_extract_raw(body, "doc")) {
                        if doc_raw.starts_with('{') && doc_raw.ends_with('}') {
                            let safe = sanitize_id(&id);
                            let _ = fs::write(projects_for_ipc.join(format!("{safe}.flowdraw")), doc_raw);
                            // Also keep an organized per-project folder inside FlowDraw_Progetti/<Title>/flowchart/
                            let proj_title = json_get_str(doc_raw, "title").unwrap_or_else(|| safe.clone());
                            let folder = sanitize_folder_name(&proj_title);
                            let flow_dir = workspace_for_ipc.join(&folder).join("flowchart");
                            let _ = fs::create_dir_all(&flow_dir);
                            let _ = fs::write(flow_dir.join(format!("{folder}.flowdraw")), doc_raw);
                        }
                    }
                }
                Some("save_project_file") => {
                    if let (Some(proj), Some(sub), Some(fname), Some(content)) = (
                        json_get_str(body, "project"),
                        json_get_str(body, "subfolder"),
                        json_get_str(body, "filename"),
                        json_get_str(body, "content"),
                    ) {
                        let folder = sanitize_folder_name(&proj);
                        let safe_sub = match sub.as_str() {
                            "codice" | "flowchart" | "esportazioni" => sub.as_str(),
                            _ => "codice",
                        };
                        let safe_name = sanitize_folder_name(&fname);
                        let target_dir = workspace_for_ipc.join(&folder).join(safe_sub);
                        if fs::create_dir_all(&target_dir).is_ok() {
                            let full_path = target_dir.join(&safe_name);
                            if fs::write(&full_path, content.as_bytes()).is_ok() {
                                let _ = proxy.send_event(AppCommand::FileSaved(
                                    full_path.to_string_lossy().to_string(),
                                    target_dir.to_string_lossy().to_string(),
                                ));
                            }
                        }
                    }
                }
                Some("open_folder") => {
                    if let Some(p) = json_get_str(body, "path") {
                        let target = if p.is_empty() {
                            workspace_for_ipc.clone()
                        } else {
                            PathBuf::from(p)
                        };
                        if target.exists() {
                            #[cfg(target_os = "windows")]
                            {
                                let _ = Command::new("explorer.exe").arg(&target).spawn();
                            }
                        }
                    }
                }
                Some("delete_project") => {
                    if let Some(id) = json_get_str(body, "id") {
                        let safe = sanitize_id(&id);
                        let _ = fs::remove_file(projects_for_ipc.join(format!("{safe}.flowdraw")));
                    }
                }
                Some("win_ready") => { let _ = proxy.send_event(AppCommand::ShowWindow); }
                Some("win_min") => { let _ = proxy.send_event(AppCommand::Minimize); }
                Some("win_max") => { let _ = proxy.send_event(AppCommand::Maximize); }
                Some("win_drag") => { let _ = proxy.send_event(AppCommand::DragWindow); }
                Some("win_close") => { let _ = proxy.send_event(AppCommand::CloseWindow); }
                Some("apply_update") => {
                    if let Some(url) = json_get_str(body, "url") {
                        let proxy_upd = proxy.clone();
                        std::thread::spawn(move || {
                            if let Err(msg) = run_safe_self_update(&url) {
                                let _ = proxy_upd.send_event(AppCommand::UpdateError(msg));
                            } else {
                                let _ = proxy_upd.send_event(AppCommand::CloseWindow);
                            }
                        });
                    }
                }
                Some("publish_release") => {
                    if let (Some(script), Some(ver)) = (owner_script_ipc.clone(), json_get_str(body, "version")) {
                        let notes = json_get_str(body, "notes").unwrap_or_else(|| format!("Aggiornamento FlowDraw v{ver}"));
                        let proxy_pub = proxy.clone();
                        std::thread::spawn(move || {
                            #[cfg(target_os = "windows")]
                            let res = {
                                use std::os::windows::process::CommandExt;
                                let dir = script.parent().unwrap_or_else(|| Path::new("."));
                                Command::new("powershell.exe")
                                    .current_dir(dir)
                                    .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"])
                                    .arg(&script)
                                    .arg(&ver)
                                    .arg(&notes)
                                    .creation_flags(0x0800_0000)
                                    .status()
                            };
                            #[cfg(not(target_os = "windows"))]
                            let res: std::io::Result<std::process::ExitStatus> = Err(std::io::Error::new(std::io::ErrorKind::Unsupported, "Windows only"));

                            match res {
                                Ok(st) if st.success() => {
                                    let _ = proxy_pub.send_event(AppCommand::PublishDone(true, format!("Release v{ver} pubblicata su GitHub!")));
                                }
                                _ => {
                                    let _ = proxy_pub.send_event(AppCommand::PublishDone(false, "Pubblicazione fallita (controlla che non ci siano altre finestre FlowDraw aperte)".to_string()));
                                }
                            }
                        });
                    }
                }
                Some("save_settings") => {
                    if let Some(cfg_raw) = json_extract_raw(body, "settings") {
                        if cfg_raw.starts_with('{') && cfg_raw.ends_with('}') && cfg_raw.len() <= 32768 {
                            let _ = fs::write(&settings_ipc, cfg_raw.as_bytes());
                        }
                    }
                }
                Some("set_school_lock") => {
                    if let Some(cfg_raw) = json_extract_raw(body, "config") {
                        if cfg_raw.starts_with('{') && cfg_raw.ends_with('}') && cfg_raw.len() <= 16384 {
                            let _ = fs::write(&school_lock_ipc, cfg_raw.as_bytes());
                        }
                    }
                }
                Some("clear_school_lock") => {
                    let supplied = json_get_str(body, "pinHash").unwrap_or_default();
                    let can_clear = if let Ok(existing) = fs::read_to_string(&school_lock_ipc) {
                        let stored = json_get_str(&existing, "pinHash").unwrap_or_default();
                        stored.is_empty() || stored == supplied
                    } else {
                        true
                    };
                    if can_clear {
                        let _ = fs::remove_file(&school_lock_ipc);
                    }
                }
                Some("start_lan_server") => {
                    if !lan_running_ipc.swap(true, Ordering::SeqCst) {
                        let flag = lan_running_ipc.clone();
                        let proxy_lan = proxy.clone();
                        std::thread::spawn(move || {
                            run_lan_ws_server(flag, proxy_lan);
                        });
                    }
                }
                Some("stop_lan_server") => {
                    lan_running_ipc.store(false, Ordering::SeqCst);
                    let _ = proxy.send_event(AppCommand::LanServerStatus(false, String::new(), 0));
                }
                Some("win_resize") => {
                    let dir = match json_get_str(body, "dir").as_deref() {
                        Some("n") => Some(ResizeDirection::North),
                        Some("s") => Some(ResizeDirection::South),
                        Some("e") => Some(ResizeDirection::East),
                        Some("w") => Some(ResizeDirection::West),
                        Some("ne") => Some(ResizeDirection::NorthEast),
                        Some("nw") => Some(ResizeDirection::NorthWest),
                        Some("se") => Some(ResizeDirection::SouthEast),
                        Some("sw") => Some(ResizeDirection::SouthWest),
                        _ => None,
                    };
                    if let Some(d) = dir {
                        let _ = proxy.send_event(AppCommand::ResizeWindow(d));
                    }
                }
                _ => {}
            }
        })
        .with_devtools(cfg!(debug_assertions))
        .with_background_color((17, 17, 19, 255))
        .with_url("flowdraw://localhost/index.html");

    if !hydrate_js.is_empty() {
        builder = builder.with_initialization_script(&hydrate_js);
    }

    #[cfg(target_os = "windows")]
    let builder = builder.with_https_scheme(true);

    let mut webview = Some(builder.build(&window)?);
    let mut shown = false;
    let mut last_maximized = false;

    // Safety fallback: ensure window becomes visible even if JS takes longer than expected
    let proxy_fallback = event_loop.create_proxy();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(2200));
        let _ = proxy_fallback.send_event(AppCommand::ShowWindow);
    });

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            }
            | Event::UserEvent(AppCommand::CloseWindow) => {
                window.set_visible(false);
                let _ = webview.take();
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent {
                event: WindowEvent::Resized(_),
                ..
            } => {
                let is_max = window.is_maximized();
                if is_max != last_maximized {
                    last_maximized = is_max;
                    if let Some(wv) = webview.as_ref() {
                        let _ = wv.evaluate_script(&format!(
                            "if(window.__onWindowMaximized)window.__onWindowMaximized({is_max});"
                        ));
                    }
                }
            }
            Event::UserEvent(AppCommand::ShowWindow) => {
                if !shown {
                    shown = true;
                    window.set_visible(true);
                    window.set_focus();
                    let is_max = window.is_maximized();
                    last_maximized = is_max;
                    if let Some(wv) = webview.as_ref() {
                        let _ = wv.evaluate_script(&format!(
                            "if(window.__onWindowMaximized)window.__onWindowMaximized({is_max});"
                        ));
                    }
                }
            }
            Event::UserEvent(AppCommand::SetTitle(title)) => {
                window.set_title(&title);
            }
            Event::UserEvent(AppCommand::SetTheme(theme)) => {
                window.set_theme(theme);
            }
            Event::UserEvent(AppCommand::Minimize) => {
                window.set_minimized(true);
            }
            Event::UserEvent(AppCommand::Maximize) => {
                let next_max = !window.is_maximized();
                window.set_maximized(next_max);
                last_maximized = next_max;
                if let Some(wv) = webview.as_ref() {
                    let _ = wv.evaluate_script(&format!(
                        "if(window.__onWindowMaximized)window.__onWindowMaximized({next_max});"
                    ));
                }
            }
            Event::UserEvent(AppCommand::DragWindow) => {
                let _ = window.drag_window();
            }
            Event::UserEvent(AppCommand::ResizeWindow(dir)) => {
                if !window.is_maximized() {
                    let _ = window.drag_resize_window(dir);
                }
            }
            Event::UserEvent(AppCommand::UpdateError(msg)) => {
                if let Some(wv) = webview.as_ref() {
                    let safe = msg.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', "");
                    let _ = wv.evaluate_script(&format!(
                        "if(window.__onUpdateError)window.__onUpdateError(\"{safe}\");"
                    ));
                }
            }
            Event::UserEvent(AppCommand::PublishDone(ok, msg)) => {
                if let Some(wv) = webview.as_ref() {
                    let safe = msg.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', "");
                    let _ = wv.evaluate_script(&format!(
                        "if(window.__onPublishDone)window.__onPublishDone({ok},\"{safe}\");"
                    ));
                }
            }
            Event::UserEvent(AppCommand::FileSaved(full_path, folder_path)) => {
                if let Some(wv) = webview.as_ref() {
                    let s1 = full_path.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', "");
                    let s2 = folder_path.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', "");
                    let _ = wv.evaluate_script(&format!(
                        "if(window.__onFileSaved)window.__onFileSaved(\"{s1}\",\"{s2}\");"
                    ));
                }
            }
            Event::UserEvent(AppCommand::LanServerStatus(running, ip, port)) => {
                if let Some(wv) = webview.as_ref() {
                    let safe_ip = ip.replace('"', "");
                    let url = if running { format!("http://{safe_ip}:{port}") } else { String::new() };
                    let _ = wv.evaluate_script(&format!(
                        "if(window.__onLanServerStatus)window.__onLanServerStatus({{running:{running},ip:\"{safe_ip}\",port:{port},url:\"{url}\"}});"
                    ));
                }
            }
            _ => {}
        }
    });
}

// =========================================================================
// Lightweight RFC 6455 LAN WebSocket + Embedded Asset HTTP Server (Zero External Crates)
// =========================================================================
fn sha1_digest(data: &[u8]) -> [u8; 20] {
    let mut h: [u32; 5] = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut msg = data.to_vec();
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in msg.chunks_exact(64) {
        let mut w = [0u32; 80];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([chunk[i * 4], chunk[i * 4 + 1], chunk[i * 4 + 2], chunk[i * 4 + 3]]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }
        let (mut a, mut b, mut c, mut d, mut e) = (h[0], h[1], h[2], h[3], h[4]);
        for i in 0..80 {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A827999u32),
                20..=39 => (b ^ c ^ d, 0x6ED9EBA1u32),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1BBCDCu32),
                _ => (b ^ c ^ d, 0xCA62C1D6u32),
            };
            let temp = a.rotate_left(5).wrapping_add(f).wrapping_add(e).wrapping_add(k).wrapping_add(w[i]);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
    }
    let mut out = [0u8; 20];
    for (idx, word) in h.iter().enumerate() {
        out[idx * 4..idx * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 { TABLE[((n >> 6) & 63) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[(n & 63) as usize] as char } else { '=' });
    }
    out
}

fn ws_accept_key(client_key: &str) -> String {
    let mut combined = String::with_capacity(client_key.len() + 36);
    combined.push_str(client_key.trim());
    combined.push_str("258EAFA5-E914-47DA-95CA-C5AB0DC85B11");
    base64_encode(&sha1_digest(combined.as_bytes()))
}

fn ws_encode_text(payload: &str) -> Vec<u8> {
    let bytes = payload.as_bytes();
    let mut frame = Vec::with_capacity(bytes.len() + 10);
    frame.push(0x81); // FIN + Text
    if bytes.len() < 126 {
        frame.push(bytes.len() as u8);
    } else if bytes.len() <= 65535 {
        frame.push(126);
        frame.extend_from_slice(&(bytes.len() as u16).to_be_bytes());
    } else {
        frame.push(127);
        frame.extend_from_slice(&(bytes.len() as u64).to_be_bytes());
    }
    frame.extend_from_slice(bytes);
    frame
}

fn ws_read_frame(stream: &mut TcpStream) -> Option<(u8, Vec<u8>)> {
    let mut hdr = [0u8; 2];
    stream.read_exact(&mut hdr).ok()?;
    let opcode = hdr[0] & 0x0F;
    let masked = (hdr[1] & 0x80) != 0;
    let mut len = (hdr[1] & 0x7F) as u64;
    if len == 126 {
        let mut b = [0u8; 2];
        stream.read_exact(&mut b).ok()?;
        len = u16::from_be_bytes(b) as u64;
    } else if len == 127 {
        let mut b = [0u8; 8];
        stream.read_exact(&mut b).ok()?;
        len = u64::from_be_bytes(b);
    }
    if len > 2 * 1024 * 1024 {
        return None;
    }
    let mut mask = [0u8; 4];
    if masked {
        stream.read_exact(&mut mask).ok()?;
    }
    let mut data = vec![0u8; len as usize];
    stream.read_exact(&mut data).ok()?;
    if masked {
        for (i, byte) in data.iter_mut().enumerate() {
            *byte ^= mask[i % 4];
        }
    }
    Some((opcode, data))
}

fn detect_lan_ip() -> String {
    if let Ok(sock) = UdpSocket::bind("0.0.0.0:0") {
        if sock.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = sock.local_addr() {
                return addr.ip().to_string();
            }
        }
    }
    "127.0.0.1".to_string()
}

type LanRooms = Arc<Mutex<HashMap<String, Vec<(usize, TcpStream)>>>>;

fn run_lan_ws_server(running: Arc<AtomicBool>, proxy: tao::event_loop::EventLoopProxy<AppCommand>) {
    let listener = match TcpListener::bind("0.0.0.0:17890").or_else(|_| TcpListener::bind("0.0.0.0:0")) {
        Ok(l) => l,
        Err(_) => {
            running.store(false, Ordering::SeqCst);
            let _ = proxy.send_event(AppCommand::LanServerStatus(false, String::new(), 0));
            return;
        }
    };
    let port = listener.local_addr().map(|a| a.port()).unwrap_or(17890);
    let ip = detect_lan_ip();
    let _ = listener.set_nonblocking(true);
    let _ = proxy.send_event(AppCommand::LanServerStatus(true, ip, port));

    let rooms: LanRooms = Arc::new(Mutex::new(HashMap::new()));
    let next_client_id = Arc::new(std::sync::atomic::AtomicUsize::new(1));

    while running.load(Ordering::SeqCst) {
        match listener.accept() {
            Ok((stream, _)) => {
                let rooms_c = rooms.clone();
                let cid = next_client_id.fetch_add(1, Ordering::Relaxed);
                std::thread::spawn(move || {
                    handle_lan_client(stream, cid, rooms_c);
                });
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(std::time::Duration::from_millis(60));
            }
            Err(_) => break,
        }
    }
}

fn handle_lan_client(mut stream: TcpStream, cid: usize, rooms: LanRooms) {
    let _ = stream.set_nonblocking(false);
    let mut req_buf = [0u8; 4096];
    let n = match stream.read(&mut req_buf) {
        Ok(n) if n > 0 => n,
        _ => return,
    };
    let req_str = String::from_utf8_lossy(&req_buf[..n]);
    let first_line = req_str.lines().next().unwrap_or("");
    let raw_target = first_line.split_whitespace().nth(1).unwrap_or("/");
    let (path_only, query_str) = raw_target.split_once('?').unwrap_or((raw_target, ""));

    // WebSocket Upgrade
    let ws_key = req_str
        .lines()
        .find_map(|ln| {
            let (k, v) = ln.split_once(':')?;
            if k.trim().eq_ignore_ascii_case("sec-websocket-key") {
                Some(v.trim().to_string())
            } else {
                None
            }
        });

    if path_only == "/ws" {
        if let Some(key) = ws_key {
            let accept = ws_accept_key(&key);
            let resp = format!(
                "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n"
            );
            if stream.write_all(resp.as_bytes()).is_err() {
                return;
            }
            let room = query_str
                .split('&')
                .find_map(|kv| kv.strip_prefix("room="))
                .unwrap_or("default")
                .to_string();
            let welcome = format!(
                "{{\"t\":\"welcome\",\"id\":\"lan_{cid}\",\"role\":\"editor\",\"color\":\"#6366f1\",\"peers\":[]}}"
            );
            let _ = stream.write_all(&ws_encode_text(&welcome));

            if let Ok(clone_stream) = stream.try_clone() {
                if let Ok(mut map) = rooms.lock() {
                    map.entry(room.clone()).or_default().push((cid, clone_stream));
                }
            }

            while let Some((opcode, data)) = ws_read_frame(&mut stream) {
                if opcode == 0x8 {
                    break;
                }
                if opcode == 0x9 {
                    let mut pong = vec![0x8A, data.len().min(125) as u8];
                    pong.extend_from_slice(&data[..data.len().min(125)]);
                    let _ = stream.write_all(&pong);
                    continue;
                }
                if opcode == 0x1 {
                    if let Ok(text) = String::from_utf8(data) {
                        let frame = ws_encode_text(&text);
                        if let Ok(mut map) = rooms.lock() {
                            if let Some(clients) = map.get_mut(&room) {
                                clients.retain_mut(|(other_id, peer_stream)| {
                                    if *other_id == cid {
                                        return true;
                                    }
                                    peer_stream.write_all(&frame).is_ok()
                                });
                            }
                        }
                    }
                }
            }

            if let Ok(mut map) = rooms.lock() {
                if let Some(clients) = map.get_mut(&room) {
                    clients.retain(|(id, _)| *id != cid);
                }
            }
            return;
        }
    }

    // HTTP /api/health
    if path_only == "/api/health" {
        let body = b"{\"ok\":true,\"lan\":true}";
        let hdr = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(hdr.as_bytes());
        let _ = stream.write_all(body);
        return;
    }

    // Serve embedded frontend assets over LAN HTTP so lab PCs/tablets can open FlowDraw directly in browser!
    let asset = serve_embedded_asset(path_only);
    let status = asset.status();
    let mime = asset
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream");
    let body = asset.body().as_ref();
    let hdr = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        status.as_u16(),
        status.canonical_reason().unwrap_or("OK"),
        body.len()
    );
    let _ = stream.write_all(hdr.as_bytes());
    let _ = stream.write_all(body);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rfc6455_ws_accept_key() {
        // Official RFC 6455 Section 1.3 test vector
        assert_eq!(
            ws_accept_key("dGhlIHNhbXBsZSBub25jZQ=="),
            "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
        );
    }

    #[test]
    fn test_ws_encode_text_small_and_medium() {
        let f1 = ws_encode_text("hello");
        assert_eq!(f1[0], 0x81);
        assert_eq!(f1[1], 5);
        assert_eq!(&f1[2..], b"hello");

        let big = "a".repeat(300);
        let f2 = ws_encode_text(&big);
        assert_eq!(f2[0], 0x81);
        assert_eq!(f2[1], 126);
        assert_eq!(u16::from_be_bytes([f2[2], f2[3]]), 300);
        assert_eq!(&f2[4..], big.as_bytes());
    }

    #[test]
    fn test_json_get_str() {
        assert_eq!(json_get_str(r#"{"cmd":"start_lan_server"}"#, "cmd").as_deref(), Some("start_lan_server"));
    }
}
