// Run from the app directory with swift tests/private-webkit.swift on macOS.
// Nonpersistent WebKit data store, file-only resources, synthetic data only.
import AppKit
import WebKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
func source(_ file: String) throws -> String {
    try String(contentsOf: root.appendingPathComponent(file), encoding: .utf8)
}
let test = try source("tests/private-snapshot.js") + source("tests/private-device.js") +
    source("vault.js").replacingOccurrences(of: "const TaskareVault =", with: "const Trial =")
    .replacingOccurrences(of: "return {protect,load", with: "return {checked,encodeParts,protect,load") + """
    const uid='sample';
    const check = Trial.checked;
    if (!sessionStorage.getItem('sample')) {
      const source=defaultDb();
      source.originNotes=[];
      source.notes['2026-01-01']='test🌙';
      const {code,wrapped}=await PrivateSnapshot.prepare(uid);
      const session=await PrivateSnapshot.unlock(uid,wrapped,code);
      const copy=await session.backup(Trial.pack(source,null),1,Trial.encodeParts);
      const receipt={uid,rev:1,hash:copy.header.hash};
      await PrivateDevice.enroll(uid,receipt,copy,code,check);
      sessionStorage.setItem('sample',JSON.stringify(copy));
      return 'reload';
    }
    const copy=JSON.parse(sessionStorage.getItem('sample'));
    const {ledger,...records}=await PrivateDevice.reopen(uid,copy,check);
    if(records.notes['2026-01-01']!=='test🌙') throw Error('decryption');
    if(!db.notes['2026-01-01']) {
      db.notes['2026-01-02']='before';
      if(!TaskareVault.store(db)) throw Error('storage');
      const restoring=TaskareVault.restore(TaskareVault.backup({...defaultDb(),...records},ledger));
      document.querySelector('#vault-dialog [data-choice=merge]').click();
      return 'restoring';
    }
    if(db.notes['2026-01-02']!=='before'||db.notes['2026-01-01']!=='test🌙'||db.settings.syncEnabled) throw Error('merge');
    setScreen('ledger');
    document.getElementById('ledger-theme').click();
    if(!document.querySelector('#scr-ledger .lb-pinned #lb-period .lb-month')) throw Error('header');
    return 'done';
    """
final class Probe: NSObject, WKNavigationDelegate {
    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        print(error.localizedDescription)
        exit(1)
    }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        print("local page loaded")
        view.callAsyncJavaScript(test, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                switch value as? String {
                case "reload": view.reload()
                case "restoring": break
                case "done": print("PASS macOS WebKit key reload, decryption, local merge and ledger header"); exit(0)
                default: exit(1)
                }
            case .failure(let error):
                print((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error.localizedDescription)
                exit(1)
            }
        }
    }
}
let app = NSApplication.shared
let probe = Probe()
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let view = WKWebView(frame: NSRect(x:0,y:0,width:390,height:844), configuration:config)
view.navigationDelegate = probe
let html = try source("index.html").replacingOccurrences(of: "<head>", with: """
<head><meta http-equiv="Content-Security-Policy" content="default-src 'self' file: data: blob: 'unsafe-inline'; connect-src 'none'; worker-src 'none'">
""")
precondition(html.contains("connect-src 'none'"))
let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:false)
let page = folder.appendingPathComponent("index.html")
for item in try FileManager.default.contentsOfDirectory(at:root,includingPropertiesForKeys:nil)
    where ["js","css"].contains(item.pathExtension) {
    try FileManager.default.copyItem(at:item,to:folder.appendingPathComponent(item.lastPathComponent))
}
try html.write(to:page,atomically:true,encoding:.utf8)
let window = NSWindow(contentRect:view.frame,styleMask:.borderless,backing:.buffered,defer:false)
window.contentView = view
window.setFrameOrigin(NSPoint(x:-5000,y:-5000))
window.orderBack(nil)
view.loadFileURL(page,allowingReadAccessTo:folder)
DispatchQueue.main.asyncAfter(deadline:.now()+25) {print("WebKit timeout");exit(1)}
app.run()
