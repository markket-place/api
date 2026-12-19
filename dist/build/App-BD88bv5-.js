import{r as a,j as t,i as b,R as w,f$ as K,a as T,E as C,dz as p,y as D,g0 as X,g1 as nt,d as Q,g2 as $e,g3 as ye,g4 as Z,eW as oe,g5 as rt,cK as Ce,g6 as at,g7 as ot,g8 as Ee,g9 as it,cI as F,ga as De,gb as lt,gc as dt,d1 as ne,k as ct,gd as Y,ge as ut,bG as Ie,gf as gt,gg as ht,gh as Re,ap as Te,gi as Fe,gj as pt,gk as ft,gl as mt,gm as xt,gn as bt,c as jt,go as vt,gp as wt,gq as je,gr as St,gs as Mt,gt as $t,gu as yt,dC as Ct,gv as Et,dB as Dt,gw as It,gx as Rt,gy as Tt,L as ve,P as Ae,bY as Ft,gz as At,gA as Lt,gB as kt,gC as Ot,gD as Pt,gE as _t,gF as Nt,gG as Ut,gH as Ht,gI as Wt,gJ as Vt,gK as Bt,gL as zt,gM as Gt,gN as H,gO as Zt,gP as Qt,gQ as Kt,W as Xt,X as Yt}from"./strapi-I82cOWj-.js";const Le=a.createContext(null),qt=b(w)`
  position: relative;
  display: flex;
  flex-direction: column;
  /* Flex child of the admin's scrolling column: fill the space left under the
     top banners, not 100% of the column, or the sidebar ends off-screen. */
  flex: 1;
  min-height: 0;
`,Jt=({children:e,onDrop:s,disabled:n=!1})=>{const[i,r]=a.useState(!1),c=a.useRef(0),g=a.useMemo(()=>({isDragging:i}),[i]);a.useEffect(()=>{const l=()=>{r(!1),c.current=0},h=m=>{m.relatedTarget||(r(!1),c.current=0)};return document.addEventListener("dragend",l),document.addEventListener("dragleave",h),()=>{document.removeEventListener("dragend",l),document.removeEventListener("dragleave",h)}},[]);const d=a.useCallback(l=>{l.preventDefault(),l.stopPropagation(),!n&&l.dataTransfer.types.includes("Files")&&(c.current+=1,r(!0))},[n]),o=a.useCallback(l=>{l.preventDefault(),l.stopPropagation(),c.current-=1,c.current<=0&&(r(!1),c.current=0)},[]),u=a.useCallback(l=>{l.preventDefault(),l.stopPropagation(),l.dataTransfer.dropEffect="copy"},[]),f=a.useCallback(l=>{if(l.preventDefault(),l.stopPropagation(),r(!1),c.current=0,n)return;const{files:h}=l.dataTransfer;h?.length&&s&&s(Array.from(h))},[s,n]);return t.jsx(Le.Provider,{value:g,children:t.jsx(qt,{"data-testid":"assets-dropzone",onDragEnter:d,onDragLeave:o,onDragOver:u,onDrop:f,children:e})})},ke=()=>{const e=a.useContext(Le);if(!e)throw new Error("useUploadDropZone must be used within UploadDropZone");return{isDragging:e.isDragging}},es=(e,s)=>`${e}${Math.floor(s*255).toString(16).padStart(2,"0")}`,ts=b(w)`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: ${({theme:e})=>es(e.colors.primary200,.3)};
  border: 1px solid ${({theme:e})=>e.colors.primary700};
  border-radius: ${({theme:e})=>e.borderRadius};
  z-index: 1;
  pointer-events: none;
`,ss=({children:e})=>{const{isDragging:s}=ke(),i=K()?.isInternalDragActive??!1,r=s&&!i;return t.jsxs(w,{position:"relative",children:[r&&t.jsx(ts,{}),e]})},ns=b(w)`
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
`,rs=({uploadDropZoneRef:e,folderName:s})=>{const{formatMessage:n}=T(),{isDragging:i}=ke(),c=K()?.isInternalDragActive??!1,g=i&&!c,[d,o]=a.useState(0);return a.useEffect(()=>{if(!e?.current)return;const u=()=>{const l=e.current?.getBoundingClientRect();l&&o(h=>h!==l.left?l.left:h)};u();const f=new ResizeObserver(u);return f.observe(e.current),()=>f.disconnect()},[e]),g?t.jsxs(ns,{$leftContentWidth:d,children:[t.jsx(C,{textColor:"neutral0",children:n({id:p("dropzone.upload.message"),defaultMessage:"Drop here to upload to"})}),t.jsxs(D,{gap:2,alignItems:"center",children:[t.jsx(X,{width:20,height:20,fill:"neutral0"}),t.jsx(C,{textColor:"neutral0",fontWeight:"semiBold",children:s})]})]}):null},re="4.4rem",as="1.6rem",we={minWidth:re,minHeight:re},os=b(D)`
  margin-left: calc((${as} - ${re}) / 2);
`,is=b(C)`
  min-width: 0;
`,Se=b.span`
  flex-shrink: 0;
  color: ${({theme:e})=>e.colors.neutral500};
  font-size: ${({theme:e})=>e.fontSizes[4]};
  font-weight: ${({theme:e})=>e.fontWeights.bold};
`,ls=({currentFolderId:e,title:s,onSelectFolder:n})=>{const{formatMessage:i}=T(),{ancestors:r}=nt(e),c=i({id:p("plugin.home"),defaultMessage:"Home"});return t.jsxs(D,{alignItems:"center",gap:1,minWidth:0,children:[t.jsxs(os,{tag:"nav",alignItems:"center",gap:1,shrink:0,"aria-label":i({id:p("asset-picker.breadcrumbs.label"),defaultMessage:"Folder navigation"}),children:[t.jsx(Q,{label:c,variant:"ghost",onClick:()=>n(null),...we,children:t.jsx($e,{})}),r.length>0&&t.jsxs(t.Fragment,{children:[t.jsx(Se,{"aria-hidden":!0,children:"/"}),t.jsx(ye,{tag:Q,icon:t.jsx(oe,{}),variant:"ghost",...we,label:i({id:p("asset-picker.breadcrumbs.more"),defaultMessage:"Show more folders"}),children:r.map(g=>t.jsx(Z,{onSelect:()=>n(g.id??null),children:g.name},g.id))})]})]}),t.jsx(Se,{"aria-hidden":!0,children:"/"}),t.jsx(D,{minWidth:0,paddingLeft:2,children:t.jsx(is,{variant:"alpha",tag:"h1",ellipsis:!0,children:s})})]})},Oe=e=>{const{isMovePending:s,isValidDropTarget:n}=K()??{isMovePending:!1,isValidDropTarget:()=>!1},{active:i}=rt(),r=e.id==null?at:ot(e.id),c={kind:"folder-tree-target",id:e.id,name:e.name},g=Ce({id:r,data:c,disabled:s}),d=n(e.id),o=g.isOver;return{droppable:g,isOver:o,showValidDropHighlight:o&&d,showInvalidDropCursor:o&&!d&&i!=null}},ds=4,cs=(e,s)=>{if(s==null)return null;const n=Ee(e,s);return!n||n.length-1<ds?null:{root:n[0],hidden:n.slice(1,-2),parent:n[n.length-2]}},us=b.div`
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
`,gs=({folder:e,parentId:s,menuPosition:n,returnFocusTo:i,onCloseMenu:r})=>{const{formatMessage:c}=T();return t.jsx(it,{folder:e,dragData:{kind:"folder",id:e.id,name:e.name,parentId:s},showRename:!1,children:({items:g,dialogs:d})=>t.jsxs(t.Fragment,{children:[t.jsx(us,{children:t.jsxs(F.Root,{modal:!1,children:[t.jsx(F.Trigger,{tag:Q,icon:t.jsx(oe,{}),variant:"ghost",size:"S",onClick:o=>o.stopPropagation(),label:c({id:p("sidebar.tree.actions"),defaultMessage:"Actions for {name}"},{name:e.name})}),t.jsx(De,{popoverPlacement:"bottom-end",zIndex:2,minWidth:"22rem",children:g})]})}),n!==null&&t.jsx(lt,{position:n,open:!0,label:c({id:p("list.folder.context-menu.label"),defaultMessage:"Folder actions"}),returnFocusTo:i,onClose:r,children:g}),d]})})},hs=600,Pe=({isOver:e,canExpand:s,onExpand:n})=>{a.useEffect(()=>{if(!e||!s)return;const i=setTimeout(n,hs);return()=>clearTimeout(i)},[e,s,n])},ie=b.button`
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

  ${({$isValidDropTarget:e,theme:s})=>e&&Y`
      outline: 1px dashed ${s.colors.primary600};
      outline-offset: -1px;
    `}

  &:focus-visible {
    outline: 2px solid ${({theme:e})=>e.colors.primary600};
    outline-offset: -2px;
  }
`,ps=(e,s)=>({start:`${s} ${s} 0 0`,middle:"0",end:`0 0 ${s} ${s}`})[e],le=b(D)`
  cursor: ${({$isMovePending:e,$isInvalidDropCursor:s})=>e?"wait":s?"not-allowed":"default"};
  pointer-events: ${({$isMovePending:e})=>e?"none":"auto"};
  border-radius: ${({$openPathSegment:e,theme:s})=>e?ps(e,s.borderRadius):s.borderRadius};
  background: ${({$isActive:e,$openPathSegment:s,theme:n})=>e?n.colors.primary100:s?n.colors.neutral100:"transparent"};

  // The whole row lights up, so pointing anywhere along it — chevron, label or
  // the actions trigger — reads as one target. A path row steps past its tint
  // rather than to primary100, which would make it look like a second open
  // folder (and, in dark mode, is the same colour as the tint).
  &:hover {
    background: ${({$isActive:e,$openPathSegment:s,theme:n})=>e?n.colors.primary100:s?n.colors.neutral150:n.colors.neutral100};
  }

  ${({$isValidDropTarget:e,theme:s})=>e&&Y`
      background: ${s.colors.primary100};
      outline: 1px dashed ${s.colors.primary600};
      outline-offset: -1px;

      &:hover {
        background: ${s.colors.primary100};
      }
    `}
`,fs=(e,s)=>{const[n,i]=a.useState(()=>new Set);a.useEffect(()=>{if(s==null)return;const d=Ee(e,s)?.slice(0,-1).map(o=>o.id).filter(o=>o!=null);!d||d.length===0||i(o=>{const u=new Set(o);let f=!1;for(const l of d)u.has(l)||(u.add(l),f=!0);return f?u:o})},[e,s]);const r=a.useCallback(d=>{i(o=>{const u=new Set(o);return u.has(d)?u.delete(d):u.add(d),u})},[]),c=a.useCallback(d=>{i(o=>{if(o.has(d))return o;const u=new Set(o);return u.add(d),u})},[]);return{isExpanded:a.useCallback(d=>n.has(d),[n]),toggleExpanded:r,expandFolder:c}},q=b.ul`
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
`,ms=1.6,xs=4,_e=e=>Math.min(e,xs)*ms,de=.8,ce=.4,W=b(D)`
  width: 2.4rem;
  height: 2.4rem;
  min-width: 2.4rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
`,bs=b(Q)`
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
`,js=b(Re)`
  transform: rotate(${({$expanded:e})=>e?"0deg":"-90deg"});
  transition: transform 0.2s ease;
`,vs=({id:e,name:s,parentId:n,folderChildren:i,level:r,currentFolderId:c,showActiveFolder:g,isExpanded:d,onToggle:o,onExpand:u,onSelect:f,isMovePending:l,ancestorNames:h,isHiddenAncestor:m=!1,openPathSegment:j,subtree:v})=>{const{formatMessage:x}=T(),S=i.length>0,E=d(e)&&S,I=g&&c===e,A=[x({id:p("plugin.name"),defaultMessage:"Media Library"}),...h,s].join(" / "),{droppable:{setNodeRef:M},isOver:L,showValidDropHighlight:P,showInvalidDropCursor:R}=Oe({id:e,name:s}),J=a.useCallback(()=>u(e),[e,u]),[ue,_]=a.useState(null),k=a.useRef(null);return Pe({isOver:L,canExpand:!m&&S&&!E,onExpand:J}),t.jsxs("li",{children:[t.jsxs(le,{ref:M,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${_e(r)+de}rem`,paddingRight:`${ce}rem`,gap:1,$isActive:I,$openPathSegment:j,$isValidDropTarget:P,$isInvalidDropCursor:R,$isMovePending:l,onContextMenu:$=>{gt($)&&($.preventDefault(),_({x:$.clientX,y:$.clientY}))},children:[m?t.jsx(W,{"aria-hidden":!0}):t.jsx(bs,{label:S?x({id:p(E?"sidebar.tree.collapse":"sidebar.tree.expand"),defaultMessage:E?"Collapse {name}":"Expand {name}"},{name:s}):x({id:p("sidebar.tree.no-subfolders"),defaultMessage:"The folder {name} has no subfolders"},{name:s}),disabled:!S,onClick:$=>{$.stopPropagation(),o(e)},variant:"ghost",withTooltip:!1,"aria-expanded":S?E:void 0,children:t.jsx(js,{$expanded:E,fill:"neutral500"})}),t.jsx(w,{flex:"1",minWidth:0,children:t.jsx(Ie,{label:A,children:t.jsx(ie,{ref:k,type:"button",$isActive:I,$isValidDropTarget:P,$isInvalidDropCursor:R,$isMovePending:l,"aria-current":I?"page":void 0,onClick:()=>f(e),"data-testid":`folder-tree-node-${e}`,"data-folder-id":e,children:t.jsx(C,{ellipsis:!0,variant:"omega",fontWeight:I?"semiBold":"regular",children:s})})})}),t.jsx(gs,{folder:{id:e,name:s},parentId:n,menuPosition:ue,returnFocusTo:k.current,onCloseMenu:()=>_(null)})]}),S&&E&&!m&&(v??t.jsx(q,{children:i.map($=>t.jsx(V,{node:$,parentId:e,level:r+1,currentFolderId:c,showActiveFolder:g,isExpanded:d,onToggle:o,onExpand:u,onSelect:f,isMovePending:l,ancestorNames:[...h,s]},$.id??$.name))}))]})},V=({node:e,...s})=>e.id==null?null:t.jsx(vs,{...s,id:e.id,name:e.name??"",folderChildren:e.children??[]}),ws=b(C)`
  font-style: italic;
`,Ss=b(ht)`
  transform: rotate(${({$expanded:e})=>e?"90deg":"0deg"});
  transition: transform 0.2s ease;
`,Ms=({branch:e,isOpen:s,onOpenChange:n,...i})=>{const{formatMessage:r}=T(),c=a.useId(),g=a.useCallback(()=>n(!0),[n]),d=e.root.name??"",o=e.hidden.map(l=>l.name??""),{setNodeRef:u,isOver:f}=Ce({id:ut(e.root.id),disabled:i.isMovePending});return Pe({isOver:f,canExpand:!s,onExpand:g}),t.jsxs("li",{children:[t.jsx(le,{ref:u,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${_e(1)+de}rem`,paddingRight:`${ce}rem`,$isInvalidDropCursor:f,$isMovePending:i.isMovePending,children:t.jsx(Ie,{label:o.join(" / "),children:t.jsxs(ie,{type:"button",$isActive:!1,$isInvalidDropCursor:f,$isMovePending:i.isMovePending,"aria-expanded":s,"aria-controls":s?c:void 0,onClick:()=>n(!s),"data-testid":"folder-tree-hidden-ancestors",children:[t.jsx(W,{children:t.jsx(oe,{"aria-hidden":!0,fill:"neutral500"})}),t.jsx(w,{flex:"1",minWidth:0,children:t.jsx(ws,{ellipsis:!0,variant:"omega",textColor:"neutral600",children:r({id:p("sidebar.tree.hidden-ancestors"),defaultMessage:"{count, plural, one {# parent folder} other {# parent folders}}"},{count:e.hidden.length})})}),t.jsx(W,{children:t.jsx(Ss,{"aria-hidden":!0,$expanded:s,fill:"neutral500"})})]})})}),s&&t.jsx(q,{id:c,children:e.hidden.map((l,h)=>a.createElement(V,{...i,key:l.id??l.name,node:l,parentId:(h===0?e.root.id:e.hidden[h-1].id)??null,level:2,ancestorNames:[d,...o.slice(0,h)],isHiddenAncestor:!0,openPathSegment:h===0?"start":"middle"}))})]})},$s=({branch:e,...s})=>{const{currentFolderId:n}=s,[i,r]=a.useState(!1),[c,g]=a.useState(n);c!==n&&(g(n),r(!1));const d=[e.root,...e.hidden].map(o=>o.name??"");return t.jsx(V,{...s,node:e.root,parentId:null,level:0,ancestorNames:[],subtree:t.jsxs(q,{children:[t.jsx(Ms,{...s,branch:e,isOpen:i,onOpenChange:r}),t.jsx(V,{...s,node:e.parent,parentId:e.hidden[e.hidden.length-1]?.id??e.root.id??null,level:2,ancestorNames:d,openPathSegment:i?"end":void 0})]})})},ae="[data-folder-tree-root]",ys=({currentFolderId:e,showActiveFolder:s=!0,onSelectFolder:n,backgroundContextMenu:i})=>{const{formatMessage:r}=T(),{data:c=[],isLoading:g,isError:d}=dt(),{isExpanded:o,toggleExpanded:u,expandFolder:f}=fs(c,e),{isMovePending:l}=K()??{isMovePending:!1},h=a.useMemo(()=>cs(c,e),[c,e]),m=a.useRef(!1),j=a.useCallback(M=>{m.current=M!==e&&document.activeElement?.closest(ae)!=null,n(M)},[e,n]);a.useEffect(()=>{!m.current||e==null||(m.current=!1,document.activeElement===document.body&&document.querySelector(`${ae} [data-folder-id="${e}"]`)?.focus())},[e]);const v={currentFolderId:e,showActiveFolder:s,isExpanded:o,onToggle:u,onExpand:f,onSelect:j,isMovePending:l},x=s&&e==null,S=r({id:p("sidebar.home"),defaultMessage:"Home"}),{droppable:{setNodeRef:E},showValidDropHighlight:I,showInvalidDropCursor:A}=Oe({id:null,name:S});return t.jsxs(ne.Main,{"data-folder-tree-root":!0,"aria-label":r({id:p("sidebar.tree.aria-label"),defaultMessage:"Media library folders"}),children:[i,t.jsx(ne.Header,{label:r({id:p("sidebar.title"),defaultMessage:"Media library"})}),t.jsx(ne.Content,{children:t.jsxs(D,{direction:"column",alignItems:"stretch",padding:3,children:[t.jsx(le,{ref:E,"data-native-context-menu":!0,alignItems:"center",paddingLeft:`${de}rem`,paddingRight:`${ce}rem`,$isActive:x,$isValidDropTarget:I,$isInvalidDropCursor:A,$isMovePending:l,children:t.jsxs(ie,{type:"button",$isActive:x,$isValidDropTarget:I,$isInvalidDropCursor:A,$isMovePending:l,"aria-current":x?"page":void 0,onClick:()=>n(null),"data-testid":"folder-tree-home",children:[t.jsx(W,{children:t.jsx($e,{"aria-hidden":!0,width:"1.6rem",height:"1.6rem"})}),t.jsx(C,{variant:"omega",fontWeight:x?"semiBold":"regular",children:S})]})}),t.jsxs(w,{marginTop:4,children:[t.jsxs(D,{alignItems:"center",gap:1,paddingTop:1,paddingBottom:1,paddingLeft:2,paddingRight:2,children:[t.jsx(W,{children:t.jsx(X,{"aria-hidden":!0,width:"1.6rem",height:"1.6rem",fill:"neutral500"})}),t.jsx(C,{variant:"sigma",textColor:"neutral600",style:{textTransform:"uppercase"},children:r({id:p("sidebar.folders"),defaultMessage:"Folders"})})]}),g?t.jsx(D,{justifyContent:"center",padding:1,paddingTop:2,children:t.jsx(ct,{children:r({id:p("sidebar.tree.loading"),defaultMessage:"Loading folders..."})})}):d?t.jsx(w,{padding:1,paddingTop:2,children:t.jsx(C,{variant:"pi",textColor:"danger600",children:r({id:p("sidebar.tree.error"),defaultMessage:"Could not load folders."})})}):c.length===0?t.jsx(w,{padding:1,paddingTop:2,children:t.jsx(C,{variant:"pi",textColor:"neutral500",children:r({id:p("sidebar.tree.empty"),defaultMessage:"No folders yet"})})}):t.jsx(q,{children:c.map(M=>h&&M.id===h.root.id?t.jsx($s,{branch:h,...v},M.id):t.jsx(V,{node:M,parentId:null,level:0,ancestorNames:[],...v},M.id??M.name))})]})]})})]})},Cs="[data-strapi-main-content]",Es=["[data-native-context-menu]","thead","a","button","input","textarea","select",'[contenteditable="true"]'].join(", "),Ds={position:"fixed",width:0,height:0,minWidth:0,minHeight:0,padding:0,border:0,opacity:0,overflow:"hidden",pointerEvents:"none"},Is={height:0},Me=({onCreateFolder:e,onImportFiles:s,onImportFromUrl:n,disabled:i,containerSelector:r=Cs,locations:c})=>{const{formatMessage:g}=T(),[d,o]=a.useState(null),[u,f]=a.useState(null),l=a.useCallback(j=>f(j),[]);a.useEffect(()=>{const j=u?.closest(r);if(!j||i)return;const v=x=>{x.target instanceof Element&&(x.target.closest(Es)||(x.preventDefault(),o({x:x.clientX,y:x.clientY})))};return j.addEventListener("contextmenu",v),()=>j.removeEventListener("contextmenu",v)},[u,i,r]);const h=t.jsxs(t.Fragment,{children:[t.jsx(F.Item,{onSelect:e,startIcon:t.jsx(X,{}),children:g({id:p("folder.create.title"),defaultMessage:"New folder"})}),t.jsx(F.Item,{onSelect:s,startIcon:t.jsx(Te,{}),children:g({id:p("import-files"),defaultMessage:"File upload"})}),t.jsx(F.Item,{onSelect:n,startIcon:t.jsx(Fe,{}),children:g({id:p("import-from-url"),defaultMessage:"File upload from URL"})})]}),m=j=>t.jsxs(F.Root,{modal:!1,open:d!==null,onOpenChange:v=>{v||o(null)},children:[t.jsx(F.Trigger,{tabIndex:-1,endIcon:null,"aria-label":g({id:p("list.context-menu.label"),defaultMessage:"Media library actions"}),style:{...Ds,top:d?.y??0,left:d?.x??0}}),t.jsxs(De,{popoverPlacement:"bottom-start",zIndex:2,minWidth:"22rem",onCloseAutoFocus:v=>v.preventDefault(),children:[j,h]})]});return t.jsxs(t.Fragment,{children:[t.jsx("div",{ref:l,style:Is,"aria-hidden":!0}),!i&&(c?t.jsx(pt,{locations:c,children:({count:j,hasActions:v,items:x,dialogs:S})=>t.jsxs(t.Fragment,{children:[m(j>0&&v?t.jsxs(t.Fragment,{children:[x,t.jsx(F.Separator,{})]}):null),S]})}):m(null))]})},Rs="[data-strapi-main-content]",Ts=2e3,Fs=10,As=e=>{const s=a.useRef(new Map),n=a.useRef(null),i=a.useRef(null),r=a.useRef(e),c=a.useRef(null),g=a.useCallback(d=>{i.current?.(),i.current=null,n.current=null;const o=d?.closest(Rs);if(!o)return;const u=()=>{const f=s.current;for(f.delete(r.current),f.set(r.current,o.scrollTop);f.size>Fs;){const l=f.keys().next().value;if(l===void 0)break;f.delete(l)}};o.addEventListener("scroll",u,{passive:!0}),n.current=o,i.current=()=>o.removeEventListener("scroll",u)},[]);return a.useEffect(()=>()=>i.current?.(),[]),a.useLayoutEffect(()=>{const d=n.current;if(!d)return;r.current!==e&&(r.current=e,c.current={top:s.current.get(e)??0,deadline:Date.now()+Ts});const o=c.current;if(o){if(Date.now()>o.deadline){c.current=null;return}d.scrollTop=o.top,d.scrollTop>=o.top&&(c.current=null)}}),g},Ls=({folderId:e,search:s,searchAll:n,sort:i,filter:r})=>JSON.stringify({folderId:e,search:s,searchAll:n,sort:i,filter:r}),ks={threshold:0},Os={id:p("header.content.item-count"),defaultMessage:"{count, plural, =1 {# item} other {# items}}"},Ps=({listQueryKey:e})=>{const{clear:s}=Zt();return a.useEffect(()=>{s()},[e,s]),null},_s=b(w)`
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
  ${({$compact:e,theme:s})=>e&&Y`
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
`,Ns=b(D)`
  justify-content: space-between;
  align-items: center;
  gap: ${({theme:e})=>e.spaces[4]};

  ${({theme:e})=>e.breakpoints.medium} {
    align-items: flex-start;
  }

  h1 {
    font-size: 1.8rem;
  }
`,Us=b(Qt)`
  margin-top: ${({theme:e})=>e.spaces[5]};
  transition: margin-top 0.2s ease;

  /* Tightening the gap to the title belongs to the compact header, so it is
     scoped to the breakpoints that compact. On mobile the header never sticks,
     and this was the last thing still shifting as the page scrolled. */
  ${({$compact:e,theme:s})=>e&&Y`
      ${s.breakpoints.medium} {
        margin-top: ${s.spaces[2]};
      }
    `}
`,Hs=()=>{const{formatMessage:e}=T(),{openDetails:s}=ft(),{canCreate:n,canUpdate:i}=mt(),{currentFolderId:r,navigateToFolderId:c,searchQuery:g,isSearching:d,canSearchAll:o,isSearchingAll:u,setSearchingAll:f,clearSearch:l,listSort:h,listFilters:m,assets:j,subscribers:v,pagination:x,isLoadingAssets:S,isFetchingMore:E,hasNextPage:I,fetchNextPage:A,assetsError:M,folders:L,isLoadingFolders:P}=xt(),{title:R,itemCount:J}=bt(r),_=jt()&&r!==null&&!d&&!!R,k=a.useMemo(()=>vt(j,L),[j,L]),$=e(Os,{count:J}),Ne=R?`${R} (${$})`:e({id:"app.loading",defaultMessage:"Loading..."}),[Ue,B]=a.useState(!1),[ee,He]=wt(St.view,je.GRID),We=ee===je.GRID,[Ve,z]=a.useState(!1),ge=a.useRef(null),he=a.useRef(null),[te,Be]=a.useState(!1),ze=a.useCallback(y=>Be(!y),[]),Ge=Mt(ze,ks),[Ze]=$t(),[Qe]=yt(),{data:Ke}=Ct(),Xe=Ke?.data?.concurrentUploadRequests??1,pe=Et(),{trackUsage:N}=Dt(),fe=async(y,U)=>{if(y.length===0)return;const tt=y.reduce((O,st)=>{const be=Kt(st.type);return O[be]=(O[be]??0)+1,O},{});N("willAddMediaLibraryAssets",{location:H,...tt});const se=new FormData,xe=[];y.forEach(O=>{se.append("files",O),xe.push({name:O.name,caption:null,alternativeText:null,folder:U})}),se.append("fileInfo",JSON.stringify(xe));try{await Ze({formData:se,totalFiles:y.length,concurrency:Xe,generateAiMetadata:!!pe}).unwrap()}catch{}},G=()=>{ge.current?.click()},Ye=async y=>{const U=y.target.files;U&&U.length>0&&(N("didSelectFile",{source:"computer",location:H}),await fe(Array.from(U),r)),y.target.value=""},qe=async y=>{n&&(N("didSelectFile",{source:"computer",location:H}),await fe(y,r))},Je=async y=>{N("didSelectFile",{source:"url",location:H}),N("willAddMediaLibraryAssets",{location:H});try{await Qe({urls:y,folderId:r,generateAiMetadata:!!pe}).unwrap()}catch{}},me=Ls({folderId:r,search:g,searchAll:u,sort:`${h.assetsSort};folders=${h.foldersPosition}`,filter:m.serialized||null}),et=As(me);return t.jsxs(t.Fragment,{children:[t.jsx(Jt,{onDrop:qe,disabled:!n,children:t.jsx(It,{disabled:!i,children:t.jsx(Rt,{children:t.jsxs(Tt,{locations:k,children:[t.jsx(Ps,{listQueryKey:me}),t.jsx(ve.Root,{sideNav:t.jsx(ys,{currentFolderId:r,showActiveFolder:!u,onSelectFolder:c,backgroundContextMenu:t.jsx(Me,{disabled:!n,containerSelector:ae,onCreateFolder:()=>B(!0),onImportFiles:G,onImportFromUrl:()=>z(!0)})}),children:t.jsx(Ae.Main,{children:t.jsxs(w,{ref:he,children:[t.jsx(Ft,{children:t.jsx("input",{type:"file",ref:ge,onChange:Ye,multiple:!0})}),t.jsx(w,{ref:Ge,height:0,"aria-hidden":!0}),t.jsx(w,{ref:et,height:0,"aria-hidden":!0}),t.jsx(Me,{disabled:!n,locations:k,onCreateFolder:()=>B(!0),onImportFiles:G,onImportFromUrl:()=>z(!0)}),t.jsxs(_s,{$compact:te,children:[t.jsxs(Ns,{children:[_?t.jsx(ls,{currentFolderId:r,title:R,onSelectFolder:c}):t.jsx(C,{variant:"alpha",tag:"h1",children:Ne}),n&&t.jsxs(ye,{popoverPlacement:"bottom-end",variant:"default",endIcon:t.jsx(Re,{}),label:e({id:p("new"),defaultMessage:"New"}),children:[t.jsx(Z,{onSelect:()=>B(!0),startIcon:t.jsx(X,{}),children:e({id:p("folder.create.title"),defaultMessage:"New folder"})}),t.jsx(Z,{onSelect:G,startIcon:t.jsx(Te,{}),children:e({id:p("import-files"),defaultMessage:"File upload"})}),t.jsx(Z,{onSelect:()=>z(!0),startIcon:t.jsx(Fe,{}),children:e({id:p("import-from-url"),defaultMessage:"File upload from URL"})})]})]}),_&&t.jsx(C,{variant:"epsilon",textColor:"neutral600",tag:"p",children:$}),t.jsxs(Us,{$compact:te,children:[t.jsxs(At,{$isSearching:d,children:[t.jsx(w,{children:t.jsx(Lt,{listFilters:m})}),t.jsx(kt,{children:t.jsx(Ot,{})}),d&&t.jsx(Pt,{children:t.jsx(_t,{canSearchAll:o,isSearchingAll:u,onSearchingAllChange:f,resultCount:S||P||M?void 0:L.length+(x?.total??0)})})]}),t.jsxs(Nt,{children:[t.jsx(w,{children:t.jsx(Ut,{sort:h,showFoldersGroup:!We})}),t.jsx(Ht,{view:ee,onChange:He})]})]}),t.jsx(Wt,{listFilters:m,compact:te})]}),t.jsxs(ve.Content,{children:[v,t.jsxs(ss,{children:[t.jsx(rs,{uploadDropZoneRef:he,folderName:R}),t.jsx(Vt,{view:ee,folders:L,isLoadingFolders:P,assets:j,isLoadingAssets:S,isFetchingMore:E,hasNextPage:I,fetchNextPage:A,error:M,locations:k,searchQuery:g,assetsSort:h.assetsSort,foldersPosition:h.foldersPosition,hasActiveFilters:m.filters.length>0,onClearFilters:m.clearFilters,onAssetItemClick:s,onAddAssets:G,canAddAssets:n,onClearSearch:l})]})]})]})})})]})})})}),t.jsx(Bt,{open:Ue,mode:"create",parentFolderName:R,parentFolderId:r,onClose:()=>B(!1)}),t.jsx(zt,{open:Ve,onClose:()=>z(!1),onUpload:Je}),t.jsx(Gt,{})]})},Vs=()=>{const{formatMessage:e}=T(),s=e({id:p("plugin.name"),defaultMessage:"Media Library"});return t.jsxs(t.Fragment,{children:[t.jsx(Ae.Title,{children:s}),t.jsx(Xt,{children:t.jsx(Yt,{index:!0,element:t.jsx(Hs,{})})})]})};export{Vs as MediaLibrary};
