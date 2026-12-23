import{r as a,j as t,i as b,R as M,g8 as Y,a as A,E as I,dC as p,y as T,g9 as J,ga as pt,d as X,gb as Te,gc as Fe,gd as q,fB as ue,ge as ft,cS as Ae,gf as mt,gg as xt,gh as Le,gi as bt,cQ as k,gj as ke,gk as jt,gl as vt,d9 as le,k as wt,gm as ee,gn as yt,bH as Oe,go as Pe,gp as St,gq as Mt,gr as Ne,ap as _e,gs as Ue,gt as Ct,s as $t,gu as Et,gv as Rt,gw as Dt,gx as It,gy as Tt,gz as Ft,c as At,gA as Lt,gB as kt,gC as Ot,gD as Pt,gE as $e,gF as Nt,gG as _t,gH as Ut,gI as Ht,dF as Vt,gJ as Wt,dE as Bt,gK as zt,gL as Gt,gM as Qt,L as Ee,P as He,b$ as Kt,gN as Zt,gO as qt,gP as Xt,gQ as Yt,gR as Jt,gS as es,gT as ts,gU as ss,gV as ns,gW as as,gX as rs,gY as os,gZ as is,g_ as ls,g$ as U,h0 as ds,h1 as cs,w as us,h2 as gs,V as hs,W as ps}from"./strapi-D5JWXc1w.js";import{S as fs}from"./SettingsListToolbarFilters-DsPaAcMC.js";const Ve=a.createContext(null),ms=b(M)`
  position: relative;
  display: flex;
  flex-direction: column;
  /* Flex child of the admin's scrolling column: fill the space left under the
     top banners, not 100% of the column, or the sidebar ends off-screen. */
  flex: 1;
  min-height: 0;
`,xs=({children:e,onDrop:s,disabled:n=!1,onRefusedDrop:r})=>{const[d,i]=a.useState(!1),c=a.useRef(0),l=a.useMemo(()=>({isDragging:d}),[d]);a.useEffect(()=>{const g=()=>{i(!1),c.current=0},x=m=>{m.relatedTarget||(i(!1),c.current=0)};return document.addEventListener("dragend",g),document.addEventListener("dragleave",x),()=>{document.removeEventListener("dragend",g),document.removeEventListener("dragleave",x)}},[]);const o=a.useCallback(g=>{g.preventDefault(),g.stopPropagation(),!n&&g.dataTransfer.types.includes("Files")&&(c.current+=1,i(!0))},[n]),u=a.useCallback(g=>{g.preventDefault(),g.stopPropagation(),c.current-=1,c.current<=0&&(i(!1),c.current=0)},[]),f=a.useCallback(g=>{g.preventDefault(),g.stopPropagation(),g.dataTransfer.dropEffect=n&&!r?"none":"copy"},[n,r]),h=a.useCallback(g=>{if(g.preventDefault(),g.stopPropagation(),i(!1),c.current=0,n){g.dataTransfer.files?.length&&r?.();return}const{files:x}=g.dataTransfer;x?.length&&s&&s(Array.from(x))},[s,n,r]);return t.jsx(Ve.Provider,{value:l,children:t.jsx(ms,{"data-testid":"assets-dropzone",onDragEnter:o,onDragLeave:u,onDragOver:f,onDrop:h,children:e})})},We=()=>{const e=a.useContext(Ve);if(!e)throw new Error("useUploadDropZone must be used within UploadDropZone");return{isDragging:e.isDragging}},bs=(e,s)=>`${e}${Math.floor(s*255).toString(16).padStart(2,"0")}`,js=b(M)`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: ${({theme:e})=>bs(e.colors.primary200,.3)};
  border: 1px solid ${({theme:e})=>e.colors.primary700};
  border-radius: ${({theme:e})=>e.borderRadius};
  z-index: 1;
  pointer-events: none;
`,vs=({children:e})=>{const{isDragging:s}=We(),r=Y()?.isInternalDragActive??!1,d=s&&!r;return t.jsxs(M,{position:"relative",children:[d&&t.jsx(js,{}),e]})},ws=b(M)`
  position: fixed;
  bottom: ${({theme:e})=>e.spaces[8]};
  left: 50%;
  transform: translateX(calc(-50% + ${({$leftContentWidth:e})=>e/2}px));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({theme:e})=>e.spaces[2]};
  background: ${({theme:e})=>e.colors.primary600};
  padding: ${({theme:e})=>e.spaces[4]} ${({theme:e})=>e.spaces[6]};
  border-radius: ${({theme:e})=>e.borderRadius};
  z-index: 2;
`,ys=({uploadDropZoneRef:e,folderName:s})=>{const{formatMessage:n}=A(),{isDragging:r}=We(),i=Y()?.isInternalDragActive??!1,c=r&&!i,[l,o]=a.useState(0);return a.useEffect(()=>{if(!e?.current)return;const u=()=>{const h=e.current?.getBoundingClientRect();h&&o(g=>g!==h.left?h.left:g)};u();const f=new ResizeObserver(u);return f.observe(e.current),()=>f.disconnect()},[e]),c?t.jsxs(ws,{$leftContentWidth:l,children:[t.jsx(I,{textColor:"neutral0",children:n({id:p("dropzone.upload.message"),defaultMessage:"Drop here to upload to"})}),t.jsxs(T,{gap:2,alignItems:"center",children:[t.jsx(J,{width:20,height:20,fill:"neutral0"}),t.jsx(I,{textColor:"neutral0",fontWeight:"semiBold",children:s})]})]}):null},de="4.4rem",Ss="1.6rem",Re={minWidth:de,minHeight:de},Ms=b(T)`
  margin-left: calc((${Ss} - ${de}) / 2);
`,Cs=b(I)`
  min-width: 0;
`,De=b.span`
  flex-shrink: 0;
  color: ${({theme:e})=>e.colors.neutral500};
  font-size: ${({theme:e})=>e.fontSizes[4]};
  font-weight: ${({theme:e})=>e.fontWeights.bold};
`,$s=({currentFolderId:e,title:s,onSelectFolder:n})=>{const{formatMessage:r}=A(),{ancestors:d}=pt(e),i=r({id:p("plugin.home"),defaultMessage:"Home"});return t.jsxs(T,{alignItems:"center",gap:1,minWidth:0,children:[t.jsxs(Ms,{tag:"nav",alignItems:"center",gap:1,shrink:0,"aria-label":r({id:p("asset-picker.breadcrumbs.label"),defaultMessage:"Folder navigation"}),children:[t.jsx(X,{label:i,variant:"ghost",onClick:()=>n(null),...Re,children:t.jsx(Te,{})}),d.length>0&&t.jsxs(t.Fragment,{children:[t.jsx(De,{"aria-hidden":!0,children:"/"}),t.jsx(Fe,{tag:X,icon:t.jsx(ue,{}),variant:"ghost",...Re,label:r({id:p("asset-picker.breadcrumbs.more"),defaultMessage:"Show more folders"}),children:d.map(c=>t.jsx(q,{onSelect:()=>n(c.id??null),children:c.name},c.id))})]})]}),t.jsx(De,{"aria-hidden":!0,children:"/"}),t.jsx(T,{minWidth:0,paddingLeft:2,children:t.jsx(Cs,{variant:"alpha",tag:"h1",ellipsis:!0,children:s})})]})},Be=e=>{const{isMovePending:s,isValidDropTarget:n}=Y()??{isMovePending:!1,isValidDropTarget:()=>!1},{active:r}=ft(),d=e.id==null?mt:xt(e.id),i={kind:"folder-tree-target",id:e.id,name:e.name},c=Ae({id:d,data:i,disabled:s}),l=n(e.id),o=c.isOver;return{droppable:c,isOver:o,showValidDropHighlight:o&&l,showInvalidDropCursor:o&&!l&&r!=null}},Es=4,Rs=(e,s)=>{if(s==null)return null;const n=Le(e,s);return!n||n.length-1<Es?null:{root:n[0],hidden:n.slice(1,-2),parent:n[n.length-2]}},Ds=b.div`
  opacity: 0;

  li:hover > div > &,
  &:focus-within,
  &:has([data-state='open']) {
    opacity: 1;
  }

  // Square, matching the chevron at the other end of the row. Descendant rather
  // than child: Menu.Root renders no element today, but that is Radix's
  // business, not something to depend on.
  && button {
    width: 2.4rem;
    height: 2.4rem;
    min-width: 2.4rem;
    min-height: 2.4rem;
    padding: 0.4rem;
  }

  // The row paints its own hover, so the trigger needs a stronger one of its own
  // to read as a separate target sitting on top of it.
  && button:hover,
  && button[data-state='open'] {
    background: ${({theme:e})=>e.colors.primary200};
  }
`,Is=({folder:e,parentId:s,menuPosition:n,returnFocusTo:r,onCloseMenu:d})=>{const{formatMessage:i}=A();return t.jsx(bt,{folder:e,dragData:{kind:"folder",id:e.id,name:e.name,parentId:s},showRename:!1,children:({items:c,dialogs:l})=>t.jsxs(t.Fragment,{children:[t.jsx(Ds,{children:t.jsxs(k.Root,{modal:!1,children:[t.jsx(k.Trigger,{tag:X,icon:t.jsx(ue,{}),variant:"ghost",size:"S",onClick:o=>o.stopPropagation(),label:i({id:p("sidebar.tree.actions"),defaultMessage:"Actions for {name}"},{name:e.name})}),t.jsx(ke,{popoverPlacement:"bottom-end",zIndex:2,minWidth:"22rem",children:c})]})}),n!==null&&t.jsx(jt,{position:n,open:!0,label:i({id:p("list.folder.context-menu.label"),defaultMessage:"Folder actions"}),returnFocusTo:r,onClose:d,children:c}),l]})})},Ts=600,ze=({isOver:e,canExpand:s,onExpand:n})=>{a.useEffect(()=>{if(!e||!s)return;const r=setTimeout(n,Ts);return()=>clearTimeout(r)},[e,s,n])},ge=b.button`
  display: flex;
  align-items: center;
  // Matches the row's own gap, so Home — the one row whose icon sits inside
  // this button rather than beside it — puts its label on the same line as a
  // folder's.
  gap: ${({theme:e})=>e.spaces[1]};
  width: 100%;
  min-height: 3.2rem;
  // No padding of its own: the row owns the inset, so the label lines up with
  // the icon boxes instead of being pushed in by a second layer of spacing.
  padding: 0;
  border: 0;
  // The surface — hover, active, drop target — is painted by the row behind
  // this, so it spans the chevron and the actions menu too, not just the label.
  background: transparent;
  color: ${({$isActive:e,theme:s})=>e?s.colors.primary700:s.colors.neutral800};
  border-radius: ${({theme:e})=>e.borderRadius};
  cursor: ${({$isMovePending:e,$isInvalidDropCursor:s})=>e?"wait":s?"not-allowed":"pointer"};
  text-align: left;
  font: inherit;
  pointer-events: ${({$isMovePending:e})=>e?"none":"auto"};

  ${({$isValidDropTarget:e,theme:s})=>e&&ee`
      outline: 1px dashed ${s.colors.primary600};
      outline-offset: -1px;
    `}

  &:focus-visible {
    outline: 2px solid ${({theme:e})=>e.colors.primary600};
    outline-offset: -2px;
  }
`,Fs=(e,s)=>({start:`${s} ${s} 0 0`,middle:"0",end:`0 0 ${s} ${s}`})[e],he=b(T)`
  cursor: ${({$isMovePending:e,$isInvalidDropCursor:s})=>e?"wait":s?"not-allowed":"default"};
  pointer-events: ${({$isMovePending:e})=>e?"none":"auto"};
  border-radius: ${({$openPathSegment:e,theme:s})=>e?Fs(e,s.borderRadius):s.borderRadius};
  background: ${({$isActive:e,$openPathSegment:s,theme:n})=>e?n.colors.primary100:s?n.colors.neutral100:"transparent"};

  // The whole row lights up, so pointing anywhere along it — chevron, label or
  // the actions trigger — reads as one target. A path row steps past its tint
  // rather than to primary100, which would make it look like a second open
  // folder (and, in dark mode, is the same colour as the tint).
  &:hover {
    background: ${({$isActive:e,$openPathSegment:s,theme:n})=>e?n.colors.primary100:s?n.colors.neutral150:n.colors.neutral100};
  }

  ${({$isValidDropTarget:e,theme:s})=>e&&ee`
      background: ${s.colors.primary100};
      outline: 1px dashed ${s.colors.primary600};
      outline-offset: -1px;

      &:hover {
        background: ${s.colors.primary100};
      }
    `}
`,As=(e,s)=>{const[n,r]=a.useState(()=>new Set);a.useEffect(()=>{if(s==null)return;const l=Le(e,s)?.slice(0,-1).map(o=>o.id).filter(o=>o!=null);!l||l.length===0||r(o=>{const u=new Set(o);let f=!1;for(const h of l)u.has(h)||(u.add(h),f=!0);return f?u:o})},[e,s]);const d=a.useCallback(l=>{r(o=>{const u=new Set(o);return u.has(l)?u.delete(l):u.add(l),u})},[]),i=a.useCallback(l=>{r(o=>{if(o.has(l))return o;const u=new Set(o);return u.add(l),u})},[]);return{isExpanded:a.useCallback(l=>n.has(l),[n]),toggleExpanded:d,expandFolder:i}},te=b.ul`
  list-style: none;
  margin: 0;
  padding: 0;

  /* Grid rather than block, and load-bearing despite rendering a single column:
     a minmax(0, 1fr) track contributes a minimum of 0, which is what stops each
     row propagating the min-content width of its own label.

     Folder names ellipsize, and text-overflow needs white-space: nowrap — so a
     label's min-content width is the entire name, and no box lays out narrower
     than its min-content. In block flow that floor travels up to the SubNav
     ScrollArea, which widens the rail and shows a horizontal scrollbar instead of
     truncating the name. Nesting makes it worse: the indent is spent before the
     label is measured, so shorter names trigger it the deeper you go.

     Measured in Chromium — dropping either declaration brings the scrollbar
     back, and neither min-width nor overflow on the row is a substitute. */
  display: grid;
  grid-template-columns: minmax(0, 1fr);
`,Ls=1.6,ks=4,Ge=e=>Math.min(e,ks)*Ls,pe=.8,fe=.4,H=b(T)`
  width: 2.4rem;
  height: 2.4rem;
  min-width: 2.4rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
`,Os=b(X)`
  // Square, so it and the actions trigger read as one pair of controls.
  && {
    width: 2.4rem;
    height: 2.4rem;
    min-width: 2.4rem;
    min-height: 2.4rem;
    padding: 0.4rem;
  }

  // The row paints its own hover, so the control needs a stronger one of its own
  // to read as a separate target sitting on top of it.
  &&:hover:not([aria-disabled='true']) {
    background: ${({theme:e})=>e.colors.primary200};
  }

  &&[aria-disabled='true'] {
    background: transparent;
    border-color: transparent;
    opacity: 0.3;
  }
`,Ps=b(Ne)`
  transform: rotate(${({$expanded:e})=>e?"0deg":"-90deg"});
  transition: transform 0.2s ease;
`,Ns=({id:e,name:s,readOnly:n,readOnlyReason:r,parentId:d,folderChildren:i,level:c,currentFolderId:l,showActiveFolder:o,isExpanded:u,onToggle:f,onExpand:h,onSelect:g,isMovePending:x,ancestorNames:m,isHiddenAncestor:j=!1,openPathSegment:v,subtree:E})=>{const{formatMessage:R}=A(),y=i.length>0,D=u(e)&&y,S=o&&l===e,W=[R({id:p("plugin.name"),defaultMessage:"Media Library"}),...m,s].join(" / "),{droppable:{setNodeRef:se},isOver:ne,showValidDropHighlight:B,showInvalidDropCursor:N}=Be({id:e,name:s}),L=a.useCallback(()=>h(e),[e,h]),[z,F]=a.useState(null),G=a.useRef(null);return ze({isOver:ne,canExpand:!j&&y&&!D,onExpand:L}),t.jsxs("li",{children:[t.jsxs(he,{ref:se,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${Ge(c)+pe}rem`,paddingRight:`${fe}rem`,gap:1,$isActive:S,$openPathSegment:v,$isValidDropTarget:B,$isInvalidDropCursor:N,$isMovePending:x,onContextMenu:C=>{St(C)&&(C.preventDefault(),F({x:C.clientX,y:C.clientY}))},children:[j?t.jsx(H,{"aria-hidden":!0}):t.jsx(Os,{label:y?R({id:p(D?"sidebar.tree.collapse":"sidebar.tree.expand"),defaultMessage:D?"Collapse {name}":"Expand {name}"},{name:s}):R({id:p("sidebar.tree.no-subfolders"),defaultMessage:"The folder {name} has no subfolders"},{name:s}),disabled:!y,onClick:C=>{C.stopPropagation(),f(e)},variant:"ghost",withTooltip:!1,"aria-expanded":y?D:void 0,children:t.jsx(Ps,{$expanded:D,fill:"neutral500"})}),t.jsx(M,{flex:"1",minWidth:0,children:t.jsx(Oe,{label:W,children:t.jsx(ge,{ref:G,type:"button",$isActive:S,$isValidDropTarget:B,$isInvalidDropCursor:N,$isMovePending:x,"aria-current":S?"page":void 0,onClick:()=>g(e),"data-testid":`folder-tree-node-${e}`,"data-folder-id":e,children:t.jsx(I,{ellipsis:!0,variant:"omega",fontWeight:S?"semiBold":"regular",children:s})})})}),t.jsx(Pe,{readOnly:n,reason:r}),t.jsx(Is,{folder:{id:e,name:s,readOnly:n},parentId:d,menuPosition:z,returnFocusTo:G.current,onCloseMenu:()=>F(null)})]}),y&&D&&!j&&(E??t.jsx(te,{children:i.map(C=>t.jsx(V,{node:C,parentId:e,level:c+1,currentFolderId:l,showActiveFolder:o,isExpanded:u,onToggle:f,onExpand:h,onSelect:g,isMovePending:x,ancestorNames:[...m,s]},C.id??C.name))}))]})},V=({node:e,...s})=>e.id==null?null:t.jsx(Ns,{...s,id:e.id,name:e.name??"",readOnly:e.readOnly,readOnlyReason:e.readOnlyReason,folderChildren:e.children??[]}),_s=b(I)`
  font-style: italic;
`,Us=b(Mt)`
  transform: rotate(${({$expanded:e})=>e?"90deg":"0deg"});
  transition: transform 0.2s ease;
`,Hs=({branch:e,isOpen:s,onOpenChange:n,...r})=>{const{formatMessage:d}=A(),i=a.useId(),c=a.useCallback(()=>n(!0),[n]),l=e.root.name??"",o=e.hidden.map(h=>h.name??""),{setNodeRef:u,isOver:f}=Ae({id:yt(e.root.id),disabled:r.isMovePending});return ze({isOver:f,canExpand:!s,onExpand:c}),t.jsxs("li",{children:[t.jsx(he,{ref:u,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${Ge(1)+pe}rem`,paddingRight:`${fe}rem`,$isInvalidDropCursor:f,$isMovePending:r.isMovePending,children:t.jsx(Oe,{label:o.join(" / "),children:t.jsxs(ge,{type:"button",$isActive:!1,$isInvalidDropCursor:f,$isMovePending:r.isMovePending,"aria-expanded":s,"aria-controls":s?i:void 0,onClick:()=>n(!s),"data-testid":"folder-tree-hidden-ancestors",children:[t.jsx(H,{children:t.jsx(ue,{"aria-hidden":!0,fill:"neutral500"})}),t.jsx(M,{flex:"1",minWidth:0,children:t.jsx(_s,{ellipsis:!0,variant:"omega",textColor:"neutral600",children:d({id:p("sidebar.tree.hidden-ancestors"),defaultMessage:"{count, plural, one {# parent folder} other {# parent folders}}"},{count:e.hidden.length})})}),t.jsx(H,{children:t.jsx(Us,{"aria-hidden":!0,$expanded:s,fill:"neutral500"})})]})})}),s&&t.jsx(te,{id:i,children:e.hidden.map((h,g)=>a.createElement(V,{...r,key:h.id??h.name,node:h,parentId:(g===0?e.root.id:e.hidden[g-1].id)??null,level:2,ancestorNames:[l,...o.slice(0,g)],isHiddenAncestor:!0,openPathSegment:g===0?"start":"middle"}))})]})},Vs=({branch:e,...s})=>{const{currentFolderId:n}=s,[r,d]=a.useState(!1),[i,c]=a.useState(n);i!==n&&(c(n),d(!1));const l=[e.root,...e.hidden].map(o=>o.name??"");return t.jsx(V,{...s,node:e.root,parentId:null,level:0,ancestorNames:[],subtree:t.jsxs(te,{children:[t.jsx(Hs,{...s,branch:e,isOpen:r,onOpenChange:d}),t.jsx(V,{...s,node:e.parent,parentId:e.hidden[e.hidden.length-1]?.id??e.root.id??null,level:2,ancestorNames:l,openPathSegment:r?"end":void 0})]})})},ce="[data-folder-tree-root]",Ws=({currentFolderId:e,showActiveFolder:s=!0,onSelectFolder:n,backgroundContextMenu:r})=>{const{formatMessage:d}=A(),{data:i=[],isLoading:c,isError:l}=vt(),{isExpanded:o,toggleExpanded:u,expandFolder:f}=As(i,e),{isMovePending:h}=Y()??{isMovePending:!1},g=a.useMemo(()=>Rs(i,e),[i,e]),x=a.useRef(!1),m=a.useCallback(S=>{x.current=S!==e&&document.activeElement?.closest(ce)!=null,n(S)},[e,n]);a.useEffect(()=>{!x.current||e==null||(x.current=!1,document.activeElement===document.body&&document.querySelector(`${ce} [data-folder-id="${e}"]`)?.focus())},[e]);const j={currentFolderId:e,showActiveFolder:s,isExpanded:o,onToggle:u,onExpand:f,onSelect:m,isMovePending:h},v=s&&e==null,E=d({id:p("sidebar.home"),defaultMessage:"Home"}),{droppable:{setNodeRef:R},showValidDropHighlight:y,showInvalidDropCursor:D}=Be({id:null,name:E});return t.jsxs(le.Main,{"data-folder-tree-root":!0,"aria-label":d({id:p("sidebar.tree.aria-label"),defaultMessage:"Media library folders"}),children:[r,t.jsx(le.Header,{label:d({id:p("sidebar.title"),defaultMessage:"Media library"})}),t.jsx(le.Content,{children:t.jsxs(T,{direction:"column",alignItems:"stretch",padding:3,children:[t.jsx(he,{ref:R,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${pe}rem`,paddingRight:`${fe}rem`,$isActive:v,$isValidDropTarget:y,$isInvalidDropCursor:D,$isMovePending:h,children:t.jsxs(ge,{type:"button",$isActive:v,$isValidDropTarget:y,$isInvalidDropCursor:D,$isMovePending:h,"aria-current":v?"page":void 0,onClick:()=>n(null),"data-testid":"folder-tree-home",children:[t.jsx(H,{children:t.jsx(Te,{"aria-hidden":!0,width:"1.6rem",height:"1.6rem"})}),t.jsx(I,{variant:"omega",fontWeight:v?"semiBold":"regular",children:E})]})}),t.jsxs(M,{marginTop:4,children:[t.jsxs(T,{alignItems:"center",gap:1,paddingTop:1,paddingBottom:1,paddingLeft:2,paddingRight:2,children:[t.jsx(H,{children:t.jsx(J,{"aria-hidden":!0,width:"1.6rem",height:"1.6rem",fill:"neutral500"})}),t.jsx(I,{variant:"sigma",textColor:"neutral600",style:{textTransform:"uppercase"},children:d({id:p("sidebar.folders"),defaultMessage:"Folders"})})]}),c?t.jsx(T,{justifyContent:"center",padding:1,paddingTop:2,children:t.jsx(wt,{children:d({id:p("sidebar.tree.loading"),defaultMessage:"Loading folders..."})})}):l?t.jsx(M,{padding:1,paddingTop:2,children:t.jsx(I,{variant:"pi",textColor:"danger600",children:d({id:p("sidebar.tree.error"),defaultMessage:"Could not load folders."})})}):i.length===0?t.jsx(M,{padding:1,paddingTop:2,children:t.jsx(I,{variant:"pi",textColor:"neutral500",children:d({id:p("sidebar.tree.empty"),defaultMessage:"No folders yet"})})}):t.jsx(te,{children:i.map(S=>g&&S.id===g.root.id?t.jsx(Vs,{branch:g,...j},S.id):t.jsx(V,{node:S,parentId:null,level:0,ancestorNames:[],...j},S.id??S.name))})]})]})})]})},Bs="[data-strapi-main-content]",zs=["[data-native-context-menu]","thead","a","button","input","textarea","select",'[contenteditable="true"]'].join(", "),Gs={position:"fixed",width:0,height:0,minWidth:0,minHeight:0,padding:0,border:0,opacity:0,overflow:"hidden",pointerEvents:"none"},Qs={height:0},Ie=({onCreateFolder:e,onImportFiles:s,onImportFromUrl:n,disabled:r,containerSelector:d=Bs,locations:i})=>{const{formatMessage:c}=A(),[l,o]=a.useState(null),[u,f]=a.useState(null),h=a.useCallback(m=>f(m),[]);a.useEffect(()=>{const m=u?.closest(d);if(!m||r)return;const j=v=>{v.target instanceof Element&&(v.target.closest(zs)||(v.preventDefault(),o({x:v.clientX,y:v.clientY})))};return m.addEventListener("contextmenu",j),()=>m.removeEventListener("contextmenu",j)},[u,r,d]);const g=t.jsxs(t.Fragment,{children:[t.jsx(k.Item,{onSelect:e,startIcon:t.jsx(J,{}),children:c({id:p("folder.create.title"),defaultMessage:"New folder"})}),t.jsx(k.Item,{onSelect:s,startIcon:t.jsx(_e,{}),children:c({id:p("import-files"),defaultMessage:"File upload"})}),t.jsx(k.Item,{onSelect:n,startIcon:t.jsx(Ue,{}),children:c({id:p("import-from-url"),defaultMessage:"File upload from URL"})})]}),x=m=>t.jsxs(k.Root,{modal:!1,open:l!==null,onOpenChange:j=>{j||o(null)},children:[t.jsx(k.Trigger,{tabIndex:-1,endIcon:null,"aria-label":c({id:p("list.context-menu.label"),defaultMessage:"Media library actions"}),style:{...Gs,top:l?.y??0,left:l?.x??0}}),t.jsxs(ke,{popoverPlacement:"bottom-start",zIndex:2,minWidth:"22rem",onCloseAutoFocus:j=>j.preventDefault(),children:[m,g]})]});return t.jsxs(t.Fragment,{children:[t.jsx("div",{ref:h,style:Qs,"aria-hidden":!0}),!r&&(i?t.jsx(Ct,{locations:i,children:({count:m,hasActions:j,items:v,dialogs:E})=>t.jsxs(t.Fragment,{children:[x(m>0&&j?t.jsxs(t.Fragment,{children:[v,t.jsx(k.Separator,{})]}):null),E]})}):x(null))]})},Ks="[data-strapi-main-content]",Zs=2e3,qs=10,Xs=e=>{const s=a.useRef(new Map),n=a.useRef(null),r=a.useRef(null),d=a.useRef(e),i=a.useRef(null),c=a.useCallback(l=>{r.current?.(),r.current=null,n.current=null;const o=l?.closest(Ks);if(!o)return;const u=()=>{const f=s.current;for(f.delete(d.current),f.set(d.current,o.scrollTop);f.size>qs;){const h=f.keys().next().value;if(h===void 0)break;f.delete(h)}};o.addEventListener("scroll",u,{passive:!0}),n.current=o,r.current=()=>o.removeEventListener("scroll",u)},[]);return a.useEffect(()=>()=>r.current?.(),[]),a.useLayoutEffect(()=>{const l=n.current;if(!l)return;d.current!==e&&(d.current=e,i.current={top:s.current.get(e)??0,deadline:Date.now()+Zs});const o=i.current;if(o){if(Date.now()>o.deadline){i.current=null;return}l.scrollTop=o.top,l.scrollTop>=o.top&&(i.current=null)}}),c},Ys=({folderId:e,search:s,searchAll:n,sort:r,filter:d,plugins:i})=>JSON.stringify({folderId:e,search:s,searchAll:n,sort:r,filter:d,plugins:i}),Js={threshold:0},en={id:p("header.content.item-count"),defaultMessage:"{count, plural, =1 {# item} other {# items}}"},tn=({listQueryKey:e})=>{const{clear:s}=ds();return a.useEffect(()=>{s()},[e,s]),null},sn=b(M)`
  position: sticky;
  top: 0;
  z-index: 2;
  /* Transparent at rest (the grey page shows through); an opaque background +
     shadow appear only once it sticks and content scrolls under it. */
  background: transparent;
  /* Horizontal padding matches the list's default spacing (Layouts.Content /
     RESPONSIVE_DEFAULT_SPACING: 4 / 6 / 10) so the header lines up with the rows. */
  padding: ${({theme:e})=>`${e.spaces[6]} ${e.spaces[4]}`};
  transition:
    padding 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;

  ${({theme:e})=>e.breakpoints.medium} {
    padding-left: ${({theme:e})=>e.spaces[6]};
    padding-right: ${({theme:e})=>e.spaces[6]};
  }
  ${({theme:e})=>e.breakpoints.large} {
    padding-left: ${({theme:e})=>e.spaces[10]};
    padding-right: ${({theme:e})=>e.spaces[10]};
  }

  /* Compacting is scoped to medium and up, where the header actually sticks. On
     mobile it scrolls away with the list, so shrinking it mid-scroll animated a
     header the user could no longer see — the transition read as a glitch on the
     way back up rather than as the header settling. */
  ${({$compact:e,theme:s})=>e&&ee`
      ${s.breakpoints.medium} {
        padding-top: ${s.spaces[3]};
        padding-bottom: ${s.spaces[3]};
        padding-left: ${s.spaces[4]};
        padding-right: ${s.spaces[4]};
        background: ${s.colors.neutral0};
        box-shadow: ${s.shadows.tableShadow};
      }
      ${s.breakpoints.large} {
        padding-left: ${s.spaces[6]};
        padding-right: ${s.spaces[6]};
      }
    `}
`,nn=b(T)`
  justify-content: space-between;
  align-items: center;
  gap: ${({theme:e})=>e.spaces[4]};

  ${({theme:e})=>e.breakpoints.medium} {
    align-items: flex-start;
  }

  h1 {
    font-size: 1.8rem;
  }
`,an=b(cs)`
  margin-top: ${({theme:e})=>e.spaces[5]};
  transition: margin-top 0.2s ease;

  /* Tightening the gap to the title belongs to the compact header, so it is
     scoped to the breakpoints that compact. On mobile the header never sticks,
     and this was the last thing still shifting as the page scrolled. */
  ${({$compact:e,theme:s})=>e&&ee`
      ${s.breakpoints.medium} {
        margin-top: ${s.spaces[2]};
      }
    `}
`,rn=()=>{const{formatMessage:e}=A(),{toggleNotification:s}=$t(),{openDetails:n}=Et(),{canCreate:r,canUpdate:d}=Rt(),{toolbarFilters:i,plugins:c}=Dt(),[{query:l},o]=It(),{currentFolderId:u,navigateToFolderId:f,searchQuery:h,isSearching:g,canSearchAll:x,isSearchingAll:m,setSearchingAll:j,clearSearch:v,listSort:E,listFilters:R,assets:y,subscribers:D,pagination:S,isLoadingAssets:W,isFetchingMore:se,hasNextPage:ne,fetchNextPage:B,assetsError:N,folders:L,isLoadingFolders:z}=Tt({plugins:c}),{title:F,itemCount:G,isReadOnly:C,readOnlyReason:me}=Ft(u),O=r&&!C,xe=At()&&u!==null&&!g&&!!F,ae=a.useMemo(()=>Lt(y,L),[y,L]),Qe=a.useMemo(()=>{const w=[...L.filter($=>$.readOnly).map($=>kt($.id)),...y.filter($=>$.readOnly).map($=>Ot($.id))];return w.length>0?new Set(w):void 0},[y,L]),be=e(en,{count:G}),Ke=F?`${F} (${be})`:e({id:"app.loading",defaultMessage:"Loading..."}),[Ze,Q]=a.useState(!1),[re,qe]=Pt(Nt.view,$e.GRID),Xe=re===$e.GRID,[Ye,K]=a.useState(!1),je=a.useRef(null),ve=a.useRef(null),[oe,Je]=a.useState(!1),et=a.useCallback(w=>Je(!w),[]),tt=_t(et,Js),[st]=Ut(),[nt]=Ht(),{data:at}=Vt(),rt=at?.data?.concurrentUploadRequests??1,we=Wt(),{trackUsage:_}=Bt(),ye=async(w,$)=>{if(w.length===0)return;const gt=w.reduce((P,ht)=>{const Ce=gs(ht.type);return P[Ce]=(P[Ce]??0)+1,P},{});_("willAddMediaLibraryAssets",{location:U,...gt});const ie=new FormData,Me=[];w.forEach(P=>{ie.append("files",P),Me.push({name:P.name,caption:null,alternativeText:null,folder:$})}),ie.append("fileInfo",JSON.stringify(Me));try{await st({formData:ie,totalFiles:w.length,concurrency:rt,generateAiMetadata:!!we}).unwrap()}catch{}},Z=()=>{je.current?.click()},ot=async w=>{const $=w.target.files;O&&$&&$.length>0&&(_("didSelectFile",{source:"computer",location:U}),await ye(Array.from($),u)),w.target.value=""},it=async w=>{O&&(_("didSelectFile",{source:"computer",location:U}),await ye(w,u))},lt=()=>{s({type:"warning",message:me??e({id:p("list.read-only-folder.upload"),defaultMessage:"This folder is read-only: nothing can be uploaded into it."})})},dt=async w=>{_("didSelectFile",{source:"url",location:U}),_("willAddMediaLibraryAssets",{location:U});try{await nt({urls:w,folderId:u,generateAiMetadata:!!we}).unwrap()}catch{}},Se=Ys({folderId:u,search:h,searchAll:m,sort:`${E.assetsSort};folders=${E.foldersPosition}`,filter:R.serialized||null,plugins:c}),ct=()=>{c?o(us(l,{filters:void 0,plugins:void 0}),"push",!0):R.clearFilters()},ut=Xs(Se);return t.jsxs(t.Fragment,{children:[t.jsx(xs,{onDrop:it,disabled:!O,onRefusedDrop:r&&C?lt:void 0,children:t.jsx(zt,{disabled:!d,readOnlyKeys:Qe,children:t.jsx(Gt,{children:t.jsxs(Qt,{locations:ae,children:[t.jsx(tn,{listQueryKey:Se}),t.jsx(Ee.Root,{sideNav:t.jsx(Ws,{currentFolderId:u,showActiveFolder:!m,onSelectFolder:f,backgroundContextMenu:t.jsx(Ie,{disabled:!O,containerSelector:ce,onCreateFolder:()=>Q(!0),onImportFiles:Z,onImportFromUrl:()=>K(!0)})}),children:t.jsx(He.Main,{children:t.jsxs(M,{ref:ve,children:[t.jsx(Kt,{children:t.jsx("input",{type:"file",ref:je,onChange:ot,multiple:!0})}),t.jsx(M,{ref:tt,height:0,"aria-hidden":!0}),t.jsx(M,{ref:ut,height:0,"aria-hidden":!0}),t.jsx(Ie,{disabled:!O,locations:ae,onCreateFolder:()=>Q(!0),onImportFiles:Z,onImportFromUrl:()=>K(!0)}),t.jsxs(sn,{$compact:oe,children:[t.jsxs(nn,{children:[t.jsxs(T,{alignItems:"center",minWidth:0,children:[xe?t.jsx($s,{currentFolderId:u,title:F,onSelectFolder:f}):t.jsx(I,{variant:"alpha",tag:"h1",children:Ke}),t.jsx(Pe,{readOnly:C,reason:me})]}),O&&t.jsxs(Fe,{popoverPlacement:"bottom-end",variant:"default",endIcon:t.jsx(Ne,{}),label:e({id:p("new"),defaultMessage:"New"}),children:[t.jsx(q,{onSelect:()=>Q(!0),startIcon:t.jsx(J,{}),children:e({id:p("folder.create.title"),defaultMessage:"New folder"})}),t.jsx(q,{onSelect:Z,startIcon:t.jsx(_e,{}),children:e({id:p("import-files"),defaultMessage:"File upload"})}),t.jsx(q,{onSelect:()=>K(!0),startIcon:t.jsx(Ue,{}),children:e({id:p("import-from-url"),defaultMessage:"File upload from URL"})})]})]}),xe&&t.jsx(I,{variant:"epsilon",textColor:"neutral600",tag:"p",children:be}),t.jsxs(an,{$compact:oe,children:[t.jsxs(Zt,{$isSearching:g,children:[t.jsx(M,{children:t.jsx(qt,{listFilters:R})}),t.jsx(Xt,{children:t.jsx(Yt,{})}),g&&t.jsx(Jt,{children:t.jsx(es,{canSearchAll:x,isSearchingAll:m,onSearchingAllChange:j,resultCount:W||z||N?void 0:L.length+(S?.total??0)})})]}),i.length>0&&t.jsx("div",{className:"basis-full md:basis-auto",children:t.jsx(fs,{filters:i})}),t.jsxs(ts,{children:[t.jsx(M,{children:t.jsx(ss,{sort:E,showFoldersGroup:!Xe})}),t.jsx(ns,{view:re,onChange:qe})]})]}),t.jsx(as,{listFilters:R,compact:oe})]}),t.jsxs(Ee.Content,{children:[D,t.jsxs(vs,{children:[t.jsx(ys,{uploadDropZoneRef:ve,folderName:F}),t.jsx(rs,{view:re,folders:L,isLoadingFolders:z,assets:y,isLoadingAssets:W,isFetchingMore:se,hasNextPage:ne,fetchNextPage:B,error:N,locations:ae,searchQuery:h,assetsSort:E.assetsSort,foldersPosition:E.foldersPosition,hasActiveFilters:R.filters.length>0||c!==void 0,onClearFilters:ct,onAssetItemClick:n,onAddAssets:Z,canAddAssets:O,onClearSearch:v})]})]})]})})})]})})})}),t.jsx(os,{open:Ze,mode:"create",parentFolderName:F,parentFolderId:u,onClose:()=>Q(!1)}),t.jsx(is,{open:Ye,onClose:()=>K(!1),onUpload:dt}),t.jsx(ls,{})]})},cn=()=>{const{formatMessage:e}=A(),s=e({id:p("plugin.name"),defaultMessage:"Media Library"});return t.jsxs(t.Fragment,{children:[t.jsx(He.Title,{children:s}),t.jsx(hs,{children:t.jsx(ps,{index:!0,element:t.jsx(rn,{})})})]})};export{cn as MediaLibrary};
