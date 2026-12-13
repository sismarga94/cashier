import{B as Ce,A as we,C as Ne,D as qe,o as d,d as c,e as o,E as _e,m as E,F as M,q as A,t as g,G as me,H as re,I as Re,J as K,K as Z,j as ee,L as xe,w as D,M as $e,N as F,T as H,O as te,x as Be,y as h,P as Se,h as Ve,Q as De,R as ze,S as Qe,f as y,p as t,g as ve,U as se,W as Ee,l as Ke,b as Ue}from"#entry";import{R as Pe,f as Oe,s as w}from"./BIvtgFDX.js";import{s as ye}from"./DV2SdrOi.js";import{a as Ie,s as he}from"./B1GY9rxn.js";import{s as je}from"./BBXTS4yU.js";import{s as Fe,a as He}from"./CilQs2kK.js";import{u as Me}from"./eJet-Vcd.js";import"./DThFfQTv.js";import"./y3xpauDF.js";import"./B0j0nioo.js";var Ge=`
    .p-togglebutton {
        display: inline-flex;
        cursor: pointer;
        user-select: none;
        overflow: hidden;
        position: relative;
        color: dt('togglebutton.color');
        background: dt('togglebutton.background');
        border: 1px solid dt('togglebutton.border.color');
        padding: dt('togglebutton.padding');
        font-size: 1rem;
        font-family: inherit;
        font-feature-settings: inherit;
        transition:
            background dt('togglebutton.transition.duration'),
            color dt('togglebutton.transition.duration'),
            border-color dt('togglebutton.transition.duration'),
            outline-color dt('togglebutton.transition.duration'),
            box-shadow dt('togglebutton.transition.duration');
        border-radius: dt('togglebutton.border.radius');
        outline-color: transparent;
        font-weight: dt('togglebutton.font.weight');
    }

    .p-togglebutton-content {
        display: inline-flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: center;
        gap: dt('togglebutton.gap');
        padding: dt('togglebutton.content.padding');
        background: transparent;
        border-radius: dt('togglebutton.content.border.radius');
        transition:
            background dt('togglebutton.transition.duration'),
            color dt('togglebutton.transition.duration'),
            border-color dt('togglebutton.transition.duration'),
            outline-color dt('togglebutton.transition.duration'),
            box-shadow dt('togglebutton.transition.duration');
    }

    .p-togglebutton:not(:disabled):not(.p-togglebutton-checked):hover {
        background: dt('togglebutton.hover.background');
        color: dt('togglebutton.hover.color');
    }

    .p-togglebutton.p-togglebutton-checked {
        background: dt('togglebutton.checked.background');
        border-color: dt('togglebutton.checked.border.color');
        color: dt('togglebutton.checked.color');
    }

    .p-togglebutton-checked .p-togglebutton-content {
        background: dt('togglebutton.content.checked.background');
        box-shadow: dt('togglebutton.content.checked.shadow');
    }

    .p-togglebutton:focus-visible {
        box-shadow: dt('togglebutton.focus.ring.shadow');
        outline: dt('togglebutton.focus.ring.width') dt('togglebutton.focus.ring.style') dt('togglebutton.focus.ring.color');
        outline-offset: dt('togglebutton.focus.ring.offset');
    }

    .p-togglebutton.p-invalid {
        border-color: dt('togglebutton.invalid.border.color');
    }

    .p-togglebutton:disabled {
        opacity: 1;
        cursor: default;
        background: dt('togglebutton.disabled.background');
        border-color: dt('togglebutton.disabled.border.color');
        color: dt('togglebutton.disabled.color');
    }

    .p-togglebutton-label,
    .p-togglebutton-icon {
        position: relative;
        transition: none;
    }

    .p-togglebutton-icon {
        color: dt('togglebutton.icon.color');
    }

    .p-togglebutton:not(:disabled):not(.p-togglebutton-checked):hover .p-togglebutton-icon {
        color: dt('togglebutton.icon.hover.color');
    }

    .p-togglebutton.p-togglebutton-checked .p-togglebutton-icon {
        color: dt('togglebutton.icon.checked.color');
    }

    .p-togglebutton:disabled .p-togglebutton-icon {
        color: dt('togglebutton.icon.disabled.color');
    }

    .p-togglebutton-sm {
        padding: dt('togglebutton.sm.padding');
        font-size: dt('togglebutton.sm.font.size');
    }

    .p-togglebutton-sm .p-togglebutton-content {
        padding: dt('togglebutton.content.sm.padding');
    }

    .p-togglebutton-lg {
        padding: dt('togglebutton.lg.padding');
        font-size: dt('togglebutton.lg.font.size');
    }

    .p-togglebutton-lg .p-togglebutton-content {
        padding: dt('togglebutton.content.lg.padding');
    }

    .p-togglebutton-fluid {
        width: 100%;
    }
`,We={root:function(a){var n=a.instance,u=a.props;return["p-togglebutton p-component",{"p-togglebutton-checked":n.active,"p-invalid":n.$invalid,"p-togglebutton-fluid":u.fluid,"p-togglebutton-sm p-inputfield-sm":u.size==="small","p-togglebutton-lg p-inputfield-lg":u.size==="large"}]},content:"p-togglebutton-content",icon:"p-togglebutton-icon",label:"p-togglebutton-label"},Je=Ce.extend({name:"togglebutton",style:Ge,classes:We}),Ye={name:"BaseToggleButton",extends:Ie,props:{onIcon:String,offIcon:String,onLabel:{type:String,default:"Yes"},offLabel:{type:String,default:"No"},readonly:{type:Boolean,default:!1},tabindex:{type:Number,default:null},ariaLabelledby:{type:String,default:null},ariaLabel:{type:String,default:null},size:{type:String,default:null},fluid:{type:Boolean,default:null}},style:Je,provide:function(){return{$pcToggleButton:this,$parentInstance:this}}};function ne(e){"@babel/helpers - typeof";return ne=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(a){return typeof a}:function(a){return a&&typeof Symbol=="function"&&a.constructor===Symbol&&a!==Symbol.prototype?"symbol":typeof a},ne(e)}function Xe(e,a,n){return(a=Ze(a))in e?Object.defineProperty(e,a,{value:n,enumerable:!0,configurable:!0,writable:!0}):e[a]=n,e}function Ze(e){var a=et(e,"string");return ne(a)=="symbol"?a:a+""}function et(e,a){if(ne(e)!="object"||!e)return e;var n=e[Symbol.toPrimitive];if(n!==void 0){var u=n.call(e,a);if(ne(u)!="object")return u;throw new TypeError("@@toPrimitive must return a primitive value.")}return(a==="string"?String:Number)(e)}var Te={name:"ToggleButton",extends:Ye,inheritAttrs:!1,emits:["change"],methods:{getPTOptions:function(a){var n=a==="root"?this.ptmi:this.ptm;return n(a,{context:{active:this.active,disabled:this.disabled}})},onChange:function(a){!this.disabled&&!this.readonly&&(this.writeValue(!this.d_value,a),this.$emit("change",a))},onBlur:function(a){var n,u;(n=(u=this.formField).onBlur)===null||n===void 0||n.call(u,a)}},computed:{active:function(){return this.d_value===!0},hasLabel:function(){return we(this.onLabel)&&we(this.offLabel)},label:function(){return this.hasLabel?this.d_value?this.onLabel:this.offLabel:" "},dataP:function(){return Oe(Xe({checked:this.active,invalid:this.$invalid},this.size,this.size))}},directives:{ripple:Pe}},tt=["tabindex","disabled","aria-pressed","aria-label","aria-labelledby","data-p-checked","data-p-disabled","data-p"],nt=["data-p"];function ot(e,a,n,u,_,r){var m=Ne("ripple");return qe((d(),c("button",M({type:"button",class:e.cx("root"),tabindex:e.tabindex,disabled:e.disabled,"aria-pressed":e.d_value,onClick:a[0]||(a[0]=function(){return r.onChange&&r.onChange.apply(r,arguments)}),onBlur:a[1]||(a[1]=function(){return r.onBlur&&r.onBlur.apply(r,arguments)})},r.getPTOptions("root"),{"aria-label":e.ariaLabel,"aria-labelledby":e.ariaLabelledby,"data-p-checked":r.active,"data-p-disabled":e.disabled,"data-p":r.dataP}),[o("span",M({class:e.cx("content")},r.getPTOptions("content"),{"data-p":r.dataP}),[_e(e.$slots,"default",{},function(){return[_e(e.$slots,"icon",{value:e.d_value,class:E(e.cx("icon"))},function(){return[e.onIcon||e.offIcon?(d(),c("span",M({key:0,class:[e.cx("icon"),e.d_value?e.onIcon:e.offIcon]},r.getPTOptions("icon")),null,16)):A("",!0)]}),o("span",M({class:e.cx("label")},r.getPTOptions("label")),g(r.label),17)]})],16,nt)],16,tt)),[[m]])}Te.render=ot;var at=`
    .p-selectbutton {
        display: inline-flex;
        user-select: none;
        vertical-align: bottom;
        outline-color: transparent;
        border-radius: dt('selectbutton.border.radius');
    }

    .p-selectbutton .p-togglebutton {
        border-radius: 0;
        border-width: 1px 1px 1px 0;
    }

    .p-selectbutton .p-togglebutton:focus-visible {
        position: relative;
        z-index: 1;
    }

    .p-selectbutton .p-togglebutton:first-child {
        border-inline-start-width: 1px;
        border-start-start-radius: dt('selectbutton.border.radius');
        border-end-start-radius: dt('selectbutton.border.radius');
    }

    .p-selectbutton .p-togglebutton:last-child {
        border-start-end-radius: dt('selectbutton.border.radius');
        border-end-end-radius: dt('selectbutton.border.radius');
    }

    .p-selectbutton.p-invalid {
        outline: 1px solid dt('selectbutton.invalid.border.color');
        outline-offset: 0;
    }

    .p-selectbutton-fluid {
        width: 100%;
    }
    
    .p-selectbutton-fluid .p-togglebutton {
        flex: 1 1 0;
    }
`,lt={root:function(a){var n=a.props,u=a.instance;return["p-selectbutton p-component",{"p-invalid":u.$invalid,"p-selectbutton-fluid":n.fluid}]}},it=Ce.extend({name:"selectbutton",style:at,classes:lt}),rt={name:"BaseSelectButton",extends:Ie,props:{options:Array,optionLabel:null,optionValue:null,optionDisabled:null,multiple:Boolean,allowEmpty:{type:Boolean,default:!0},dataKey:null,ariaLabelledby:{type:String,default:null},size:{type:String,default:null},fluid:{type:Boolean,default:null}},style:it,provide:function(){return{$pcSelectButton:this,$parentInstance:this}}};function st(e,a){var n=typeof Symbol<"u"&&e[Symbol.iterator]||e["@@iterator"];if(!n){if(Array.isArray(e)||(n=Ae(e))||a){n&&(e=n);var u=0,_=function(){};return{s:_,n:function(){return u>=e.length?{done:!0}:{done:!1,value:e[u++]}},e:function(k){throw k},f:_}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var r,m=!0,p=!1;return{s:function(){n=n.call(e)},n:function(){var k=n.next();return m=k.done,k},e:function(k){p=!0,r=k},f:function(){try{m||n.return==null||n.return()}finally{if(p)throw r}}}}function ut(e){return pt(e)||ct(e)||Ae(e)||dt()}function dt(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ae(e,a){if(e){if(typeof e=="string")return ke(e,a);var n={}.toString.call(e).slice(8,-1);return n==="Object"&&e.constructor&&(n=e.constructor.name),n==="Map"||n==="Set"?Array.from(e):n==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)?ke(e,a):void 0}}function ct(e){if(typeof Symbol<"u"&&e[Symbol.iterator]!=null||e["@@iterator"]!=null)return Array.from(e)}function pt(e){if(Array.isArray(e))return ke(e)}function ke(e,a){(a==null||a>e.length)&&(a=e.length);for(var n=0,u=Array(a);n<a;n++)u[n]=e[n];return u}var Le={name:"SelectButton",extends:rt,inheritAttrs:!1,emits:["change"],methods:{getOptionLabel:function(a){return this.optionLabel?re(a,this.optionLabel):a},getOptionValue:function(a){return this.optionValue?re(a,this.optionValue):a},getOptionRenderKey:function(a){return this.dataKey?re(a,this.dataKey):this.getOptionLabel(a)},isOptionDisabled:function(a){return this.optionDisabled?re(a,this.optionDisabled):!1},isOptionReadonly:function(a){if(this.allowEmpty)return!1;var n=this.isSelected(a);return this.multiple?n&&this.d_value.length===1:n},onOptionSelect:function(a,n,u){var _=this;if(!(this.disabled||this.isOptionDisabled(n)||this.isOptionReadonly(n))){var r=this.isSelected(n),m=this.getOptionValue(n),p;if(this.multiple)if(r){if(p=this.d_value.filter(function(v){return!me(v,m,_.equalityKey)}),!this.allowEmpty&&p.length===0)return}else p=this.d_value?[].concat(ut(this.d_value),[m]):[m];else{if(r&&!this.allowEmpty)return;p=r?null:m}this.writeValue(p,a),this.$emit("change",{originalEvent:a,value:p})}},isSelected:function(a){var n=!1,u=this.getOptionValue(a);if(this.multiple){if(this.d_value){var _=st(this.d_value),r;try{for(_.s();!(r=_.n()).done;){var m=r.value;if(me(m,u,this.equalityKey)){n=!0;break}}}catch(p){_.e(p)}finally{_.f()}}}else n=me(this.d_value,u,this.equalityKey);return n}},computed:{equalityKey:function(){return this.optionValue?null:this.dataKey},dataP:function(){return Oe({invalid:this.$invalid})}},directives:{ripple:Pe},components:{ToggleButton:Te}},gt=["aria-labelledby","data-p"];function bt(e,a,n,u,_,r){var m=Re("ToggleButton");return d(),c("div",M({class:e.cx("root"),role:"group","aria-labelledby":e.ariaLabelledby},e.ptmi("root"),{"data-p":r.dataP}),[(d(!0),c(K,null,Z(e.options,function(p,v){return d(),ee(m,{key:r.getOptionRenderKey(p),modelValue:r.isSelected(p),onLabel:r.getOptionLabel(p),offLabel:r.getOptionLabel(p),disabled:e.disabled||r.isOptionDisabled(p),unstyled:e.unstyled,size:e.size,readonly:r.isOptionReadonly(p),onChange:function(L){return r.onOptionSelect(L,p,v)},pt:e.ptm("pcToggleButton")},xe({_:2},[e.$slots.option?{name:"default",fn:D(function(){return[_e(e.$slots,"option",{option:p,index:v},function(){return[o("span",M({ref_for:!0},e.ptm("pcToggleButton").label),g(r.getOptionLabel(p)),17)]})]}),key:"0"}:void 0]),1032,["modelValue","onLabel","offLabel","disabled","unstyled","size","readonly","onChange","pt"])}),128))],16,gt)}Le.render=bt;function ft(){const e=$e(),a=Me(),n=h(null),u=h([]),_=h(!1),r=h(!1),m=h([]),p=h([]),v=h(null),k=h(""),L=h(!1),O=h("cash"),N=h(0),B=h(null),V=h(""),U=h(!1),R=h(null),x=h(!1),q=Be({orderType:"dine_in",tableNumber:"",customerName:""}),I=h(null),oe=te(()=>n.value?.grandTotal??0),G=te(()=>{if(O.value!=="cash")return 0;const s=N.value-oe.value;return s>=0?s:0}),j=te(()=>({id:a.currentUser?.userId??"",name:a.currentUser?.username}));function S(){return F(H.OrderService)}function W(){return F(H.PaymentService)}function J(){return F(H.ReceiptService)}function ue(){return F(H.ProductService)}function de(){return F(H.StoreService)}async function ce(){_.value=!0;try{const s=await de().getAll(!0);I.value=s[0]??null;const f=F(H.CategoryService);p.value=await f.getAll(!0),await Y()}catch(s){C(s)}finally{_.value=!1}}async function Y(){const s=await ue().getAll(!0);m.value=v.value?s.filter(f=>f.categoryId===v.value):s}async function pe(s){v.value=s,await Y()}const ae=te(()=>{const s=k.value.toLowerCase();return s?m.value.filter(f=>f.name.toLowerCase().includes(s)||f.code.toLowerCase().includes(s)):m.value});function z(){Object.assign(q,{orderType:"dine_in",tableNumber:"",customerName:""}),x.value=!0}async function X(){if(!I.value){e.add({severity:"warn",summary:"No Active Store",detail:"Please configure an active store first.",life:4e3});return}r.value=!0;try{n.value=await S().createOrder({storeId:I.value.id,orderType:q.orderType,tableNumber:q.tableNumber||void 0,customerName:q.customerName||void 0,cashierId:j.value.id}),u.value=[],x.value=!1}catch(s){C(s)}finally{r.value=!1}}async function ge(s){if(!n.value){z();return}const f=u.value.find(P=>P.productId===s.id);if(f){await le(f.id,f.quantity+1);return}r.value=!0;try{const P=await S().addItem({orderId:n.value.id,productId:s.id,quantity:1});n.value=P.order,u.value=await S().getItems(n.value.id)}catch(P){C(P)}finally{r.value=!1}}async function le(s,f){if(n.value){if(f<=0){await ie(s);return}r.value=!0;try{n.value=await S().updateItem({itemId:s,quantity:f}),u.value=await S().getItems(n.value.id)}catch(P){C(P)}finally{r.value=!1}}}async function ie(s){if(n.value){r.value=!0;try{n.value=await S().removeItem(s),u.value=await S().getItems(n.value.id)}catch(f){C(f)}finally{r.value=!1}}}function be(){if(!n.value||n.value.grandTotal===0){e.add({severity:"warn",summary:"Empty Order",detail:"Add items before proceeding to payment.",life:3e3});return}N.value=n.value.grandTotal,O.value="cash",B.value=null,V.value="",U.value=!1,L.value=!0}async function T(){if(n.value){r.value=!0;try{const s=await W().processCashPayment({orderId:n.value.id,receivedAmount:N.value,cashierId:j.value.id});R.value=s.payment,n.value=s.order,u.value=[],L.value=!1,e.add({severity:"success",summary:"Payment Successful",detail:`Change: Rp ${G.value.toLocaleString("id-ID")}`,life:5e3})}catch(s){C(s)}finally{r.value=!1}}}async function fe(){if(n.value){r.value=!0;try{const s=await W().initiateQrisPayment({orderId:n.value.id,cashierId:j.value.id});B.value=s.payment.id,V.value=s.qrString,e.add({severity:"info",summary:"QRIS Ready",detail:"Ask customer to scan QR code.",life:3e3})}catch(s){C(s)}finally{r.value=!1}}}async function b(){if(B.value){r.value=!0;try{const s=await W().confirmQrisPayment({paymentId:B.value,confirmedBy:j.value.id});R.value=s.payment,n.value=s.order,u.value=[],U.value=!0,L.value=!1,e.add({severity:"success",summary:"QRIS Payment Confirmed",life:3e3})}catch(s){C(s)}finally{r.value=!1}}}async function l(s,f){try{const P=await S().getItems(s.id),Q=await J().getConfig();return Q.storeName=s.storeName??"",J().generateHtml({order:s,items:P,payment:f},Q)}catch(P){return C(P),"<p>Receipt generation failed.</p>"}}async function i(s){if(!R.value)return;const f=await S().getItems(s).then(()=>n.value);if(!f||!R.value)return;const P=await l(f,R.value),Q=window.open("","_blank","width=400,height=600");Q&&(Q.document.write(P),Q.document.close(),Q.print())}function $(){n.value=null,u.value=[],R.value=null,B.value=null,V.value=""}function C(s){const f=s instanceof Se?s.message:"An unexpected error occurred";e.add({severity:"error",summary:"Error",detail:f,life:5e3}),s instanceof Se||console.error(s)}return{activeOrder:n,cartItems:u,isLoading:_,isProcessing:r,products:m,filteredProducts:ae,categories:p,selectedCatId:v,productSearch:k,showPaymentDialog:L,paymentMethod:O,cashReceived:N,changeAmount:G,qrisPaymentId:B,qrisQrString:V,qrisConfirmed:U,lastPayment:R,activeStore:I,showNewOrderDialog:x,orderTypeForm:q,grandTotal:oe,initialize:ce,loadProducts:Y,selectCategory:pe,openNewOrderDialog:z,startNewOrder:X,addToCart:ge,changeItemQty:le,removeFromCart:ie,openPayment:be,processCashPayment:T,initiateQrisPayment:fe,confirmQrisPayment:b,getReceiptHtml:l,printReceipt:i,clearOrder:$}}const mt={class:"pos-shell"},vt={class:"pos-products","aria-label":"Product selection"},yt={class:"pos-products__search"},ht={class:"pos-categories",role:"tablist","aria-label":"Product categories"},_t=["aria-selected"],kt=["aria-selected","onClick"],wt={key:0,class:"pos-grid-loading"},St={key:1,class:"pos-empty"},Ct={key:2,class:"pos-product-grid",role:"list"},Pt=["disabled","aria-label","onClick"],Ot={class:"pos-product-card__code"},It={class:"pos-product-card__name"},Tt={class:"pos-product-card__price"},At={class:"pos-product-card__stock"},Lt={key:0,class:"stock-out"},Nt={key:1},qt={class:"pos-cart","aria-label":"Shopping cart"},Rt={class:"pos-cart__header"},xt={class:"pos-cart__title"},$t={key:0},Bt={key:1},Vt={key:0,class:"pos-cart__meta"},Dt={key:0},zt={key:1},Qt={class:"pos-cart__header-actions"},Et={class:"pos-cart__items",role:"list"},Kt={key:0,class:"pos-cart__empty"},Ut={class:"cart-item__info"},jt={class:"cart-item__name"},Ft={class:"cart-item__price"},Ht={class:"cart-item__qty"},Mt={class:"cart-item__qty-value"},Gt={class:"cart-item__subtotal"},Wt={class:"pos-summary","aria-label":"Order summary"},Jt={class:"pos-summary__row"},Yt={key:0,class:"pos-summary__row pos-summary__row--discount"},Xt={key:1,class:"pos-summary__row"},Zt={key:2,class:"pos-summary__row"},en={class:"pos-summary__total"},tn={class:"form-field"},nn={key:0,class:"form-field"},on={class:"form-field"},an={class:"payment-dialog"},ln={class:"payment-dialog__method"},rn={class:"payment-dialog__total"},sn={class:"payment-dialog__total-amount"},un={class:"form-field"},dn={class:"payment-dialog__change"},cn={class:"payment-dialog__change-amount"},pn={class:"quick-amounts"},gn={key:0,class:"qris-initiate"},bn={key:1,class:"qris-display"},fn={class:"qris-box","aria-label":"QRIS QR Code"},mn={class:"qris-placeholder"},vn={class:"qris-placeholder__text"},yn=["innerHTML"],hn=Ve({name:"PosPage",__name:"index",setup(e){const a=De(),{activeOrder:n,cartItems:u,isLoading:_,isProcessing:r,filteredProducts:m,categories:p,selectedCatId:v,productSearch:k,showPaymentDialog:L,paymentMethod:O,cashReceived:N,changeAmount:B,qrisPaymentId:V,qrisQrString:U,lastPayment:R,grandTotal:x,showNewOrderDialog:q,orderTypeForm:I,initialize:oe,selectCategory:G,openNewOrderDialog:j,startNewOrder:S,addToCart:W,changeItemQty:J,openPayment:ue,processCashPayment:de,initiateQrisPayment:ce,confirmQrisPayment:Y,getReceiptHtml:pe,clearOrder:ae}=ft(),z=h(!1),X=h("");ze(R,async b=>{!b||!n.value||(X.value=await pe(n.value,b),z.value=!0)});function ge(){z.value=!1,ae()}function le(){const b=window.open("","_blank","width=400,height=600");b&&(b.document.write(X.value),b.document.close(),b.print())}function ie(){a.require({message:"Clear the current order? This cannot be undone.",header:"Clear Order",icon:"pi pi-exclamation-triangle",accept:()=>ae()})}const be=te(()=>{const b=x.value,l=[1e3,2e3,5e3,1e4,2e4,5e4,1e5],i=[];i.push(b);for(const $ of l){const C=Math.ceil(b/$)*$;if(C>b&&!i.includes(C)&&i.push(C),i.length>=5)break}return i.slice(0,5)});function T(b){return`Rp ${b.toLocaleString("id-ID")}`}function fe(b){return b>=1e6?`${b/1e6}jt`:b>=1e3?`${b/1e3}rb`:String(b)}return Qe(()=>oe()),(b,l)=>(d(),c("div",mt,[o("section",vt,[o("div",yt,[y(t(He),null,{default:D(()=>[y(t(Fe),{class:"pi pi-search"}),y(t(he),{modelValue:t(k),"onUpdate:modelValue":l[0]||(l[0]=i=>se(k)?k.value=i:null),placeholder:"Search products...",class:"pos-products__search-input"},null,8,["modelValue"])]),_:1})]),o("div",ht,[o("button",{role:"tab","aria-selected":t(v)===null,class:E(["pos-cat-btn",{"pos-cat-btn--active":t(v)===null}]),onClick:l[1]||(l[1]=i=>t(G)(null))}," All ",10,_t),(d(!0),c(K,null,Z(t(p),i=>(d(),c("button",{key:i.id,role:"tab","aria-selected":t(v)===i.id,class:E(["pos-cat-btn",{"pos-cat-btn--active":t(v)===i.id}]),style:Ee({"--cat-color":i.color}),onClick:$=>t(G)(i.id)},[o("i",{class:E([i.icon,"pos-cat-btn__icon"]),"aria-hidden":"true"},null,2),ve(" "+g(i.name),1)],14,kt))),128))]),t(_)?(d(),c("div",wt,[...l[14]||(l[14]=[o("i",{class:"pi pi-spin pi-spinner"},null,-1),ve(" Loading products... ",-1)])])):t(m).length===0?(d(),c("div",St,[...l[15]||(l[15]=[o("i",{class:"pi pi-inbox"},null,-1),o("p",null,"No products found",-1)])])):(d(),c("div",Ct,[(d(!0),c(K,null,Z(t(m),i=>(d(),c("button",{key:i.id,class:E(["pos-product-card",{"pos-product-card--low-stock":i.stock<=i.minimumStock&&i.minimumStock>0}]),disabled:i.stock===0,role:"listitem","aria-label":`Add ${i.name} to cart`,onClick:$=>t(W)(i)},[o("span",Ot,g(i.code),1),o("span",It,g(i.name),1),o("span",Tt,g(T(i.sellingPrice)),1),o("span",At,[i.stock===0?(d(),c("span",Lt,"Out of stock")):(d(),c("span",Nt,"Stok: "+g(i.stock),1))])],10,Pt))),128))]))]),o("section",qt,[o("div",Rt,[o("div",null,[o("h2",xt,[t(n)?(d(),c("span",$t,g(t(n).orderNumber),1)):(d(),c("span",Bt,"New Order"))]),t(n)?(d(),c("p",Vt,[ve(g(t(n).orderType==="dine_in"?"Dine In":"Take Away")+" ",1),t(n).tableNumber?(d(),c("span",Dt," · Table "+g(t(n).tableNumber),1)):A("",!0),t(n).customerName?(d(),c("span",zt," · "+g(t(n).customerName),1)):A("",!0)])):A("",!0)]),o("div",Qt,[y(t(w),{icon:"pi pi-plus",label:"New",size:"small",outlined:"",onClick:t(j)},null,8,["onClick"]),t(n)?(d(),ee(t(w),{key:0,icon:"pi pi-trash",size:"small",severity:"danger",text:"","aria-label":"Clear order",onClick:ie})):A("",!0)])]),o("div",Et,[t(u).length===0?(d(),c("div",Kt,[...l[16]||(l[16]=[o("i",{class:"pi pi-shopping-cart","aria-hidden":"true"},null,-1),o("p",null,"Cart is empty",-1),o("p",{class:"pos-cart__empty-hint"},"Select products from the left panel",-1)])])):A("",!0),(d(!0),c(K,null,Z(t(u),i=>(d(),c("div",{key:i.id,class:"cart-item",role:"listitem"},[o("div",Ut,[o("p",jt,g(i.productName),1),o("p",Ft,g(T(i.unitPrice))+" each",1)]),o("div",Ht,[y(t(w),{icon:"pi pi-minus",text:"",size:"small",disabled:t(r),"aria-label":"Decrease quantity",onClick:$=>t(J)(i.id,i.quantity-1)},null,8,["disabled","onClick"]),o("span",Mt,g(i.quantity),1),y(t(w),{icon:"pi pi-plus",text:"",size:"small",disabled:t(r),"aria-label":"Increase quantity",onClick:$=>t(J)(i.id,i.quantity+1)},null,8,["disabled","onClick"])]),o("span",Gt,g(T(i.subtotal)),1)]))),128))]),o("div",Wt,[o("div",Jt,[l[17]||(l[17]=o("span",null,"Subtotal",-1)),o("span",null,g(T(t(n)?.subtotal??0)),1)]),(t(n)?.discountAmount??0)>0?(d(),c("div",Yt,[l[18]||(l[18]=o("span",null,"Discount",-1)),o("span",null,"-"+g(T(t(n).discountAmount)),1)])):A("",!0),(t(n)?.taxAmount??0)>0?(d(),c("div",Xt,[o("span",null,"Tax ("+g(t(n)?.taxPercent)+"%)",1),o("span",null,g(T(t(n).taxAmount)),1)])):A("",!0),(t(n)?.serviceChargeAmount??0)>0?(d(),c("div",Zt,[o("span",null,"Service ("+g(t(n)?.serviceChargePercent)+"%)",1),o("span",null,g(T(t(n).serviceChargeAmount)),1)])):A("",!0),o("div",en,[l[19]||(l[19]=o("span",null,"TOTAL",-1)),o("span",null,g(T(t(x))),1)])]),y(t(w),{label:"Process Payment",icon:"pi pi-credit-card",class:"pos-pay-btn",disabled:t(u).length===0||t(r),loading:t(r),onClick:t(ue)},null,8,["disabled","loading","onClick"])]),y(t(ye),{visible:t(q),"onUpdate:visible":l[7]||(l[7]=i=>se(q)?q.value=i:null),header:"New Order",style:{width:"380px"},modal:""},{footer:D(()=>[y(t(w),{label:"Cancel",text:"",onClick:l[6]||(l[6]=i=>q.value=!1)}),y(t(w),{label:"Start Order",loading:t(r),onClick:t(S)},null,8,["loading","onClick"])]),default:D(()=>[o("form",{class:"dialog-form",onSubmit:l[5]||(l[5]=Ke((...i)=>t(S)&&t(S)(...i),["prevent"]))},[o("div",tn,[l[20]||(l[20]=o("label",null,"Order Type",-1)),y(t(Le),{modelValue:t(I).orderType,"onUpdate:modelValue":l[2]||(l[2]=i=>t(I).orderType=i),options:[{label:"Dine In",value:"dine_in"},{label:"Take Away",value:"take_away"}],"option-label":"label","option-value":"value"},null,8,["modelValue"])]),t(I).orderType==="dine_in"?(d(),c("div",nn,[l[21]||(l[21]=o("label",{for:"table-no"},"Table Number",-1)),y(t(he),{id:"table-no",modelValue:t(I).tableNumber,"onUpdate:modelValue":l[3]||(l[3]=i=>t(I).tableNumber=i),placeholder:"e.g. T01"},null,8,["modelValue"])])):A("",!0),o("div",on,[l[22]||(l[22]=o("label",{for:"cust-name"},"Customer Name",-1)),y(t(he),{id:"cust-name",modelValue:t(I).customerName,"onUpdate:modelValue":l[4]||(l[4]=i=>t(I).customerName=i),placeholder:"Optional"},null,8,["modelValue"])])],32)]),_:1},8,["visible"]),y(t(ye),{visible:t(L),"onUpdate:visible":l[12]||(l[12]=i=>se(L)?L.value=i:null),header:"Process Payment",style:{width:"480px"},modal:""},{footer:D(()=>[y(t(w),{label:"Cancel",text:"",onClick:l[11]||(l[11]=i=>L.value=!1)}),t(O)==="cash"?(d(),ee(t(w),{key:0,label:"Confirm Cash Payment",icon:"pi pi-check",loading:t(r),disabled:t(N)<t(x),onClick:t(de)},null,8,["loading","disabled","onClick"])):t(O)==="qris"&&t(V)?(d(),ee(t(w),{key:1,label:"Confirm QRIS Paid",icon:"pi pi-check",severity:"success",loading:t(r),onClick:t(Y)},null,8,["loading","onClick"])):A("",!0)]),default:D(()=>[o("div",an,[o("div",ln,[o("button",{class:E(["pay-method-btn",{"pay-method-btn--active":t(O)==="cash"}]),onClick:l[8]||(l[8]=i=>{O.value="cash",V.value=null,U.value=""})},[...l[23]||(l[23]=[o("i",{class:"pi pi-money-bill"},null,-1),o("span",null,"Cash",-1)])],2),o("button",{class:E(["pay-method-btn",{"pay-method-btn--active":t(O)==="qris"}]),onClick:l[9]||(l[9]=i=>O.value="qris")},[...l[24]||(l[24]=[o("i",{class:"pi pi-qrcode"},null,-1),o("span",null,"QRIS",-1)])],2)]),o("div",rn,[l[25]||(l[25]=o("span",{class:"payment-dialog__total-label"},"Total Due",-1)),o("span",sn,g(T(t(x))),1)]),t(O)==="cash"?(d(),c(K,{key:0},[o("div",un,[l[26]||(l[26]=o("label",{for:"cash-received"},"Cash Received (Rp)",-1)),y(t(je),{id:"cash-received",modelValue:t(N),"onUpdate:modelValue":l[10]||(l[10]=i=>se(N)?N.value=i:null),min:t(x),locale:"id-ID",class:"cash-input"},null,8,["modelValue","min"])]),o("div",dn,[l[27]||(l[27]=o("span",null,"Change",-1)),o("span",cn,g(T(t(B))),1)]),o("div",pn,[(d(!0),c(K,null,Z(be.value,i=>(d(),ee(t(w),{key:i,label:fe(i),size:"small",outlined:"",onClick:$=>N.value=i},null,8,["label","onClick"]))),128))])],64)):t(O)==="qris"?(d(),c(K,{key:1},[t(V)?(d(),c("div",bn,[o("div",fn,[o("div",mn,[l[28]||(l[28]=o("i",{class:"pi pi-qrcode qris-placeholder__icon"},null,-1)),o("p",vn,g(t(U)),1),l[29]||(l[29]=o("p",{class:"qris-placeholder__hint"},"Ask customer to scan with any QRIS app",-1))])]),l[30]||(l[30]=o("p",{class:"qris-info"},"After customer scans and pays, confirm below.",-1))])):(d(),c("div",gn,[y(t(w),{label:"Generate QR Code",icon:"pi pi-qrcode",loading:t(r),onClick:t(ce)},null,8,["loading","onClick"])]))],64)):A("",!0)])]),_:1},8,["visible"]),y(t(ye),{visible:z.value,"onUpdate:visible":l[13]||(l[13]=i=>z.value=i),header:"Receipt",style:{width:"340px"},modal:""},{footer:D(()=>[y(t(w),{label:"Close",text:"",onClick:ge}),y(t(w),{label:"Print",icon:"pi pi-print",onClick:le})]),default:D(()=>[o("div",{class:"receipt-preview",innerHTML:X.value},null,8,yn)]),_:1},8,["visible"])]))}}),Ln=Ue(hn,[["__scopeId","data-v-272a18d4"]]);export{Ln as default};
