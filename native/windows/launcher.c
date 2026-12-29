#define UNICODE
#define _UNICODE
#define COBJMACROS
#include <windows.h>
#include <shlobj.h>
#include <strsafe.h>
#include <WebView2.h>

#define ENTRY L"https://play.jumpers.example/index.html"
#define DOWNLOAD L"https://machine10101-vibes.github.io/Jumpers/download/"
static HWND window;
static WCHAR site[MAX_PATH], profile[MAX_PATH], loader[MAX_PATH];
static ICoreWebView2Controller *controller;
static int error(const WCHAR *message) {
    MessageBoxW(window,message,L"Jumpers",MB_OK|MB_ICONERROR);
    PostQuitMessage(1);
    return 1;
}
static HRESULT runtime(void) {
    if(MessageBoxW(window,L"Jumpers needs the Microsoft Edge WebView2 Runtime. Open the Microsoft download page?",L"Jumpers",MB_YESNO|MB_ICONINFORMATION)==IDYES)
        ShellExecuteW(window,L"open",L"https://developer.microsoft.com/microsoft-edge/webview2/",NULL,NULL,SW_SHOWNORMAL);
    PostQuitMessage(1);
    return S_OK;
}
static BOOL folder(WCHAR *out, const WCHAR *base, const WCHAR *suffix) {
    if(FAILED(StringCchPrintfW(out,MAX_PATH,L"%ls\\%ls",base,suffix))) return FALSE;
    if(CreateDirectoryW(out,NULL))return TRUE;
    DWORD attrs=GetFileAttributesW(out);
    return attrs!=INVALID_FILE_ATTRIBUTES && (attrs&FILE_ATTRIBUTE_DIRECTORY) && !(attrs&FILE_ATTRIBUTE_REPARSE_POINT);
}
// Install the exact packaged resource and hold its read lock until shutdown.
static BOOL unpack(int id,const WCHAR *base,const WCHAR *name,WCHAR *out) {
    HRSRC res=FindResourceW(NULL,MAKEINTRESOURCEW(id),RT_RCDATA);
    if(!res||FAILED(StringCchPrintfW(out,MAX_PATH,L"%ls\\%ls",base,name)))return FALSE;
    const void *data=LockResource(LoadResource(NULL,res));
    DWORD size=SizeofResource(NULL,res),count=0;
    if(!data||!size)return FALSE;
    WCHAR temp[MAX_PATH];
    if(!GetTempFileNameW(base,L"jmp",0,temp))return FALSE;
    HANDLE f=CreateFileW(temp,GENERIC_WRITE,0,NULL,TRUNCATE_EXISTING,FILE_ATTRIBUTE_NORMAL,NULL);
    BOOL ok=f!=INVALID_HANDLE_VALUE && WriteFile(f,data,size,&count,NULL)&&count==size;
    if(f!=INVALID_HANDLE_VALUE)CloseHandle(f);
    if(!ok || !MoveFileExW(temp,out,MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH)){
        DeleteFileW(temp);
        if(!ok)return FALSE;
    }
    f=CreateFileW(out,GENERIC_READ,FILE_SHARE_READ,NULL,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,NULL);
    if(f==INVALID_HANDLE_VALUE)return FALSE;
    void *buf=HeapAlloc(GetProcessHeap(),0,size);
    ok=buf && GetFileSize(f,NULL)==size && ReadFile(f,buf,size,&count,NULL) &&
        count==size && memcmp(data,buf,size)==0;
    if(buf)HeapFree(GetProcessHeap(),0,buf);
    if(!ok)CloseHandle(f);
    return ok;
}
static void resize(void){
    if(!controller)return;
    RECT r;
    GetClientRect(window,&r);
    ICoreWebView2Controller_put_Bounds(controller,r);
}
static LRESULT CALLBACK handle(HWND w,UINT msg,WPARAM a,LPARAM b){
    if(msg==WM_SIZE){resize();return 0;}
    if(msg==WM_SETFOCUS && controller){
        ICoreWebView2Controller_MoveFocus(controller,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
    }
    if(msg==WM_DPICHANGED){
        RECT *r=(RECT*)b;
        SetWindowPos(w,NULL,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER);
        return 0;
    }
    if(msg==WM_DESTROY){PostQuitMessage(0);return 0;}
    return DefWindowProcW(w,msg,a,b);
}
// These COM callbacks have static lifetime.
#define CALLBACK_OBJECT(T,N) \
 static HRESULT STDMETHODCALLTYPE N##Query(T *self,REFIID iid,void **out){ \
 if(!out)return E_POINTER; *out=NULL; \
 if(!IsEqualIID(iid,&IID_IUnknown)&&!IsEqualIID(iid,&IID_##T))return E_NOINTERFACE; \
 *out=self; return S_OK;} \
 static ULONG STDMETHODCALLTYPE N##Ref(T *self){(void)self;return 1;} \
 static T##Vtbl N##Table={N##Query,N##Ref,N##Ref,N##Invoke}; \
 static T N={&N##Table};

static HRESULT STDMETHODCALLTYPE navInvoke(ICoreWebView2NavigationStartingEventHandler *self,ICoreWebView2 *sender,ICoreWebView2NavigationStartingEventArgs *e){
    LPWSTR uri=NULL;
    BOOL user=FALSE;
    ICoreWebView2NavigationStartingEventArgs_get_Uri(e,&uri);
    ICoreWebView2NavigationStartingEventArgs_get_IsUserInitiated(e,&user);
    if(!uri || wcscmp(uri,ENTRY))ICoreWebView2NavigationStartingEventArgs_put_Cancel(e,TRUE);
    if(uri && user && !wcscmp(uri,DOWNLOAD))ShellExecuteW(window,L"open",DOWNLOAD,NULL,NULL,SW_SHOWNORMAL);
    CoTaskMemFree(uri);return S_OK;
}
CALLBACK_OBJECT(ICoreWebView2NavigationStartingEventHandler,nav)
static HRESULT STDMETHODCALLTYPE readyInvoke(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler *self,HRESULT result,ICoreWebView2Controller *c){
    if(FAILED(result)||!c)return runtime();
    ICoreWebView2Controller_AddRef(c);controller=c;
    ICoreWebView2 *web=NULL;
    ICoreWebView2_3 *host=NULL;
    ICoreWebView2Settings *s=NULL;
    EventRegistrationToken token;
    if(FAILED(ICoreWebView2Controller_get_CoreWebView2(c,&web))||
       FAILED(ICoreWebView2_QueryInterface(web,&IID_ICoreWebView2_3,(void**)&host)))return runtime();
    if(SUCCEEDED(ICoreWebView2_get_Settings(web,&s))){
        ICoreWebView2Settings_put_AreHostObjectsAllowed(s,FALSE);
        ICoreWebView2Settings_put_IsWebMessageEnabled(s,FALSE);
        ICoreWebView2Settings_put_IsZoomControlEnabled(s,FALSE);
        ICoreWebView2Settings_put_IsStatusBarEnabled(s,FALSE);
        ICoreWebView2Settings_put_AreDefaultContextMenusEnabled(s,FALSE);
        ICoreWebView2Settings_Release(s);
    }
    resize();
    if(FAILED(ICoreWebView2_3_SetVirtualHostNameToFolderMapping(host,L"play.jumpers.example",site,COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY))||
       FAILED(ICoreWebView2_add_NavigationStarting(web,&nav,&token))||
       FAILED(ICoreWebView2_Navigate(web,ENTRY)))error(L"Could not start the bundled game.");
    ICoreWebView2Controller_put_IsVisible(c,TRUE);
    ICoreWebView2Controller_MoveFocus(c,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    ICoreWebView2_3_Release(host);ICoreWebView2_Release(web);return S_OK;
}
CALLBACK_OBJECT(ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,ready)
static HRESULT STDMETHODCALLTYPE envInvoke(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *self,HRESULT result,ICoreWebView2Environment *env){
    if(FAILED(result)||!env||FAILED(ICoreWebView2Environment_CreateCoreWebView2Controller(env,window,&ready)))return runtime();
    return S_OK;
}
CALLBACK_OBJECT(ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,env)
typedef HRESULT (STDAPICALLTYPE *CreateEnv)(PCWSTR,PCWSTR,ICoreWebView2EnvironmentOptions*,ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*);
int WINAPI WinMain(HINSTANCE app,HINSTANCE previous,LPSTR command,int mode){
    SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32|LOAD_LIBRARY_SEARCH_USER_DIRS);
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if(FAILED(CoInitializeEx(NULL,COINIT_APARTMENTTHREADED)))return 1;
    WCHAR root[MAX_PATH],base[MAX_PATH],page[MAX_PATH],notice[MAX_PATH];
    if(FAILED(SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA,NULL,SHGFP_TYPE_CURRENT,root))||
        !folder(base,root,L"Jumpers")||!folder(site,base,L"Game")||!folder(profile,base,L"Profile")||
        !unpack(101,site,L"index.html",page)||!unpack(102,base,L"WebView2Loader.dll",loader)||
        !unpack(103,base,L"WebView2-LICENSE.txt",notice))return error(L"Could not prepare Jumpers in Local AppData. Close other instances and try again.");
    WNDCLASSW wc={0};
    wc.hInstance=app;wc.lpfnWndProc=handle;wc.lpszClassName=L"JumpersGame";
    wc.hIcon=LoadIconW(app,MAKEINTRESOURCEW(1));wc.hCursor=LoadCursor(NULL,IDC_ARROW);
    wc.hbrBackground=(HBRUSH)GetStockObject(BLACK_BRUSH);
    if(!RegisterClassW(&wc))return 1;
    window=CreateWindowW(wc.lpszClassName,L"Jumpers",WS_OVERLAPPEDWINDOW,CW_USEDEFAULT,CW_USEDEFAULT,1280,800,NULL,NULL,app,NULL);
    if(!window)return 1;
    ShowWindow(window,SW_SHOWMAXIMIZED);
    HMODULE lib=LoadLibraryExW(loader,NULL,LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
    CreateEnv create=lib?(CreateEnv)GetProcAddress(lib,"CreateCoreWebView2EnvironmentWithOptions"):NULL;
    if(!create||FAILED(create(NULL,profile,NULL,&env)))runtime();
    MSG msg={0};
    while(GetMessageW(&msg,NULL,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
    if(controller){ICoreWebView2Controller_Close(controller);ICoreWebView2Controller_Release(controller);}
    CoUninitialize();
    return (int)msg.wParam;
}
