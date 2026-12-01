import Foundation
import WebKit

/// Multimode's WebSockets, opened by the app instead of WebKit. Relays only let a browser page in when its Origin is
/// the game's (relay/internal/origin), and relays that have not updated yet do not know the app's seriesoftubes://game.
/// A socket the app opens itself sends no Origin, like the agents and relays that are always let in, so the app reaches
/// every server, updated or not. The page keeps using `new WebSocket(url, protocol)`: `script` replaces the class with
/// one that passes the frames through here. Text frames only, which is all Multimode sends (FEDERATION-PROTOCOL.md).
final class NativeSockets: NSObject, WKScriptMessageHandler, URLSessionWebSocketDelegate {
    static let handlerName = "sotws"

    private weak var webView: WKWebView?
    private lazy var session = URLSession(configuration: .default, delegate: self, delegateQueue: .main)
    private var tasks: [Int: URLSessionWebSocketTask] = [:]
    private var ids: [URLSessionWebSocketTask: Int] = [:]

    func attach(_ webView: WKWebView) { self.webView = webView }

    // MARK: page -> app

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let op = m["op"] as? String, let id = m["id"] as? Int else { return }
        switch op {
        case "open":
            guard let s = m["url"] as? String, let url = URL(string: s), url.scheme == "wss" || url.scheme == "ws" else {
                return emit(id, "close", 1006, "")
            }
            let protocols = (m["protocols"] as? [String]) ?? []
            let task = session.webSocketTask(with: url, protocols: protocols)
            task.maximumMessageSize = 4 << 20
            tasks[id] = task
            ids[task] = id
            task.resume()
            receive(task)
        case "send":
            guard let task = tasks[id], let data = m["data"] as? String else { return }
            task.send(.string(data)) { [weak self] error in if error != nil { self?.fail(task) } }
        case "close":
            guard let task = tasks[id] else { return }
            let code = URLSessionWebSocketTask.CloseCode(rawValue: (m["code"] as? Int) ?? 1000) ?? .normalClosure
            task.cancel(with: code, reason: ((m["reason"] as? String) ?? "").data(using: .utf8))
        default:
            break
        }
    }

    private func receive(_ task: URLSessionWebSocketTask) {
        task.receive { [weak self] result in
            guard let self, let id = self.ids[task] else { return }
            switch result {
            case .success(.string(let text)):
                self.emit(id, "message", text, "")
                self.receive(task)
            case .success(.data(let data)):
                self.emit(id, "message", String(decoding: data, as: UTF8.self), "")
                self.receive(task)
            case .success:
                self.receive(task)
            case .failure:
                self.fail(task)
            }
        }
    }

    // MARK: app -> page

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol proto: String?) {
        if let id = ids[webSocketTask] { emit(id, "open", proto ?? "", "") }
    }

    func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask,
                    didCloseWith code: URLSessionWebSocketTask.CloseCode, reason: Data?) {
        finish(webSocketTask, code: code.rawValue, reason: reason.map { String(decoding: $0, as: UTF8.self) } ?? "")
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let ws = task as? URLSessionWebSocketTask else { return }
        if error != nil { fail(ws) } else { finish(ws, code: ws.closeCode.rawValue, reason: "") }
    }

    private func fail(_ task: URLSessionWebSocketTask) {
        guard let id = ids[task] else { return }
        emit(id, "error", "", "")
        finish(task, code: 1006, reason: "")
    }

    private func finish(_ task: URLSessionWebSocketTask, code: Int, reason: String) {
        guard let id = ids.removeValue(forKey: task) else { return }
        tasks.removeValue(forKey: id)
        task.cancel()
        emit(id, "close", code == 0 ? 1006 : code, reason)
    }

    private func emit(_ id: Int, _ type: String, _ a: Any, _ b: String) {
        webView?.callAsyncJavaScript("window.__sotws&&__sotws(id,type,a,b)", arguments: ["id": id, "type": type, "a": a, "b": b],
                                     in: nil, in: .page, completionHandler: nil)
    }

    /// Runs before the page's own scripts. Only what Multimode uses of WebSocket: url, protocol, readyState, send, close,
    /// on* handlers and addEventListener, the four constants.
    static let script = """
    (()=>{const N=window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.\(handlerName);if(!N)return;
    const socks=new Map();let seq=0;
    class WebSocket extends EventTarget{
      constructor(url,protocols){super();this.url=String(url);this.readyState=0;this.protocol='';this.extensions='';this.binaryType='blob';
        this.bufferedAmount=0;this.onopen=this.onmessage=this.onerror=this.onclose=null;this._id=++seq;socks.set(this._id,this);
        N.postMessage({op:'open',id:this._id,url:this.url,protocols:protocols==null?[]:[].concat(protocols).map(String)});}
      send(d){if(this.readyState===0)throw new DOMException('Still in CONNECTING state.','InvalidStateError');
        if(this.readyState!==1)return;N.postMessage({op:'send',id:this._id,data:String(d)});}
      close(code,reason){if(this.readyState>=2)return;this.readyState=2;N.postMessage({op:'close',id:this._id,code:code||1000,reason:reason||''});}
    }
    for(const [k,v] of [['CONNECTING',0],['OPEN',1],['CLOSING',2],['CLOSED',3]]){WebSocket[k]=v;WebSocket.prototype[k]=v;}
    window.__sotws=(id,type,a,b)=>{const s=socks.get(id);if(!s)return;let ev;
      if(type==='open'){s.readyState=1;s.protocol=a||'';ev=new Event('open');}
      else if(type==='message')ev=new MessageEvent('message',{data:a});
      else if(type==='error')ev=new Event('error');
      else{s.readyState=3;socks.delete(id);ev=new CloseEvent('close',{code:a||1006,reason:b||'',wasClean:a===1000});}
      const h=s['on'+type];if(typeof h==='function')try{h.call(s,ev);}catch(e){setTimeout(()=>{throw e;});}
      s.dispatchEvent(ev);};
    Object.defineProperty(window,'WebSocket',{value:WebSocket,writable:true,configurable:true});})();
    """
}
