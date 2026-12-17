(()=>{var l=class p extends HTMLElement{constructor(){super(),this.attachShadow({mode:"open"})}connectedCallback(){this.render()}disconnectedCallback(){this.detachKept()}static get observedAttributes(){return["frameurl","isdarkmode"]}isKeepAlive(){let e=(this.getAttribute("keepAlive")||"").trim().toLowerCase();return e==="true"||e==="1"||e==="yes"}findStackingParent(){let e=this;for(;e&&(e=e.assignedSlot||e.parentElement||e.getRootNode()&&e.getRootNode().host||null,!(!e||e===document.body||e===document.documentElement));){let t=getComputedStyle(e);if(t.isolation==="isolate"||t.position!=="static"&&t.zIndex!=="auto"||t.transform!=="none"||t.filter!=="none"||parseFloat(t.opacity)<1||/paint|layout/.test(t.contain))return e.shadowRoot||e}return document.body}keepAliveStore(){let e=window.__iframeKeepAlive||(window.__iframeKeepAlive={frames:new Map,layer:null});if(!e.layer||!e.layer.isConnected){let t=document.createElement("div");t.id="iframe-keepalive-layer",t.style.cssText="position:fixed;top:0;left:0;width:0;height:0;z-index:0;",this.findStackingParent().appendChild(t),e.layer=t}return e}attachKept(e,t){let n=this.keepAliveStore(),s=(this.getAttribute("keepAliveZ")||"").trim();/^-?\d+$/.test(s)&&(n.layer.style.zIndex=s);let i=n.frames.get(t);(!i||!i.isConnected)&&(i=document.createElement("iframe"),i.setAttribute("allow","camera;microphone"),i.style.cssText="position:fixed;border:none;display:none;background:#fff;",n.layer.appendChild(i),n.frames.set(t,i)),i.getAttribute("src")!==e&&i.setAttribute("src",e),this.shadowRoot.innerHTML='<div style="width:100%;height:100%;"></div>';let r=this.shadowRoot.firstElementChild;this._keptFrame=i,i.style.display="block",this._stopTracking&&this._stopTracking();let o=!0,c="",m=()=>{if(!o)return;let a=r.getBoundingClientRect(),d=a.left+","+a.top+","+a.width+","+a.height;d!==c&&(c=d,i.style.left=a.left+"px",i.style.top=a.top+"px",i.style.width=a.width+"px",i.style.height=a.height+"px"),requestAnimationFrame(m)};requestAnimationFrame(m),this._stopTracking=()=>{o=!1}}detachKept(){this._stopTracking&&(this._stopTracking(),this._stopTracking=null),this._keptFrame&&(this._keptFrame.style.display="none",this._keptFrame=null)}attributeChangedCallback(e,t,n){t!==n&&this.render()}static get camelCaseMap(){return{screenpopurl:"screenPopUrl",screenpoptarget:"screenPopTarget",agentid:"agentId",agentname:"agentName",agentemailid:"agentEmailId",agentdn:"agentDn",customername:"customerName",customernumber:"customerNumber",isdarkmode:"isDarkMode",currenttaskid:"currentTaskID",bookid:"bookId",phonenumber:"phoneNumber"}}isValidUrl(e){if(!e)return!1;let t=e.trim();return t===""||t==="null"||t==="undefined"||t.startsWith("$STORE")?!1:/^https?:\/\//i.test(t)}normalizeParamValue(e){if(e==null)return"null";let t=String(e).trim();return t===""||t==="undefined"||t.startsWith("$STORE")?"null":t}toCamelCase(e){let t=p.camelCaseMap,n=e.toLowerCase();return t[n]||e}renderEmptyState(e){this.shadowRoot.innerHTML=`
      <style>
        .empty {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          font-family: sans-serif;
          color: #6b7280;
          padding: 16px;
          text-align: center;
        }
      </style>
      <div class="empty">${e}</div>
    `}render(){let e=this.getAttribute("frameURL");if(!this.isValidUrl(e)){console.warn("[iframe-component] frameURL not ready or invalid:",e),this.renderEmptyState("iframeURL is invalid");return}let t=new URLSearchParams;for(let r of this.attributes){if(r.name.toLowerCase()==="frameurl"||r.name.toLowerCase()==="keepalive"||r.name.toLowerCase()==="keepalivez")continue;let o=this.toCamelCase(r.name);t.append(o,this.normalizeParamValue(r.value))}let n=e.trim(),s=t.toString();if(s){let r=n.includes("?")?"&":"?";n=`${n}${r}${s}`}let i;try{i=new URL(n).href}catch(r){console.error("[iframe-component] Malformed final URL:",n,r),this.renderEmptyState("iframeURL is invalid");return}if(console.log("[iframe-component] Loading:",i),this.isKeepAlive()){this.attachKept(encodeURI(i),e.trim());return}this.detachKept(),this.shadowRoot.innerHTML=`
      <style>
        iframe {
          width: 100%;
          height: 100%;
          border: none;
        }
      </style>
      <iframe src="${encodeURI(i)}" allow="camera;microphone"></iframe>
    `}};customElements.get("iframe-component")||customElements.define("iframe-component",l);})();
