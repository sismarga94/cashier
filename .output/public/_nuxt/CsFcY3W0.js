import{B as Ce,A as we,C as qe,D as Re,o as d,d as c,e as o,E as _e,m as E,F as M,q as A,t as g,G as me,H as se,I as xe,J as K,K as Z,j as ee,L as Ve,w as z,M as $e,_ as Be,N as F,T as H,O as te,x as De,y as h,P as Se,h as ze,Q as Qe,R as Ee,S as Ke,f as y,p as t,g as ve,U as ue,W as Ue,l as je,b as Fe}from"#entry";import{R as Pe,f as Oe,s as S}from"./BIvtgFDX.js";import{s as ye}from"./DV2SdrOi.js";import{a as Ie,s as he}from"./B1GY9rxn.js";import{s as He}from"./BBXTS4yU.js";import{s as Me,a as Ge}from"./CilQs2kK.js";import{u as We}from"./eJet-Vcd.js";import"./DThFfQTv.js";import"./y3xpauDF.js";import"./B0j0nioo.js";var Je=`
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
`,Ye={root:function(a){var n=a.instance,u=a.props;return["p-togglebutton p-component",{"p-togglebutton-checked":n.active,"p-invalid":n.$invalid,"p-togglebutton-fluid":u.fluid,"p-togglebutton-sm p-inputfield-sm":u.size==="small","p-togglebutton-lg p-inputfield-lg":u.size==="large"}]},content:"p-togglebutton-content",icon:"p-togglebutton-icon",label:"p-togglebutton-label"},Xe=Ce.extend({name:"togglebutton",style:Je,classes:Ye}),Ze={name:"BaseToggleButton",extends:Ie,props:{onIcon:String,offIcon:String,onLabel:{type:String,default:"Yes"},offLabel:{type:String,default:"No"},readonly:{type:Boolean,default:!1},tabindex:{type:Number,default:null},ariaLabelledby:{type:String,default:null},ariaLabel:{type:String,default:null},size:{type:String,default:null},fluid:{type:Boolean,default:null}},style:Xe,provide:function(){return{$pcToggleButton:this,$parentInstance:this}}};function ne(e){"@babel/helpers - typeof";return ne=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(a){return typeof a}:function(a){return a&&typeof Symbol=="function"&&a.constructor===Symbol&&a!==Symbol.prototype?"symbol":typeof a},ne(e)}function et(e,a,n){return(a=tt(a))in e?Object.defineProperty(e,a,{value:n,enumerable:!0,configurable:!0,writable:!0}):e[a]=n,e}function tt(e){var a=nt(e,"string");return ne(a)=="symbol"?a:a+""}function nt(e,a){if(ne(e)!="object"||!e)return e;var n=e[Symbol.toPrimitive];if(n!==void 0){var u=n.call(e,a);if(ne(u)!="object")return u;throw new TypeError("@@toPrimitive must return a primitive value.")}return(a==="string"?String:Number)(e)}var Te={name:"ToggleButton",extends:Ze,inheritAttrs:!1,emits:["change"],methods:{getPTOptions:function(a){var n=a==="root"?this.ptmi:this.ptm;return n(a,{context:{active:this.active,disabled:this.disabled}})},onChange:function(a){!this.disabled&&!this.readonly&&(this.writeValue(!this.d_value,a),this.$emit("change",a))},onBlur:function(a){var n,u;(n=(u=this.formField).onBlur)===null||n===void 0||n.call(u,a)}},computed:{active:function(){return this.d_value===!0},hasLabel:function(){return we(this.onLabel)&&we(this.offLabel)},label:function(){return this.hasLabel?this.d_value?this.onLabel:this.offLabel:" "},dataP:function(){return Oe(et({checked:this.active,invalid:this.$invalid},this.size,this.size))}},directives:{ripple:Pe}},ot=["tabindex","disabled","aria-pressed","aria-label","aria-labelledby","data-p-checked","data-p-disabled","data-p"],at=["data-p"];function lt(e,a,n,u,_,r){var f=qe("ripple");return Re((d(),c("button",M({type:"button",class:e.cx("root"),tabindex:e.tabindex,disabled:e.disabled,"aria-pressed":e.d_value,onClick:a[0]||(a[0]=function(){return r.onChange&&r.onChange.apply(r,arguments)}),onBlur:a[1]||(a[1]=function(){return r.onBlur&&r.onBlur.apply(r,arguments)})},r.getPTOptions("root"),{"aria-label":e.ariaLabel,"aria-labelledby":e.ariaLabelledby,"data-p-checked":r.active,"data-p-disabled":e.disabled,"data-p":r.dataP}),[o("span",M({class:e.cx("content")},r.getPTOptions("content"),{"data-p":r.dataP}),[_e(e.$slots,"default",{},function(){return[_e(e.$slots,"icon",{value:e.d_value,class:E(e.cx("icon"))},function(){return[e.onIcon||e.offIcon?(d(),c("span",M({key:0,class:[e.cx("icon"),e.d_value?e.onIcon:e.offIcon]},r.getPTOptions("icon")),null,16)):A("",!0)]}),o("span",M({class:e.cx("label")},r.getPTOptions("label")),g(r.label),17)]})],16,at)],16,ot)),[[f]])}Te.render=lt;var it=`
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
`,rt={root:function(a){var n=a.props,u=a.instance;return["p-selectbutton p-component",{"p-invalid":u.$invalid,"p-selectbutton-fluid":n.fluid}]}},st=Ce.extend({name:"selectbutton",style:it,classes:rt}),ut={name:"BaseSelectButton",extends:Ie,props:{options:Array,optionLabel:null,optionValue:null,optionDisabled:null,multiple:Boolean,allowEmpty:{type:Boolean,default:!0},dataKey:null,ariaLabelledby:{type:String,default:null},size:{type:String,default:null},fluid:{type:Boolean,default:null}},style:st,provide:function(){return{$pcSelectButton:this,$parentInstance:this}}};function dt(e,a){var n=typeof Symbol<"u"&&e[Symbol.iterator]||e["@@iterator"];if(!n){if(Array.isArray(e)||(n=Ae(e))||a){n&&(e=n);var u=0,_=function(){};return{s:_,n:function(){return u>=e.length?{done:!0}:{done:!1,value:e[u++]}},e:function(w){throw w},f:_}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var r,f=!0,p=!1;return{s:function(){n=n.call(e)},n:function(){var w=n.next();return f=w.done,w},e:function(w){p=!0,r=w},f:function(){try{f||n.return==null||n.return()}finally{if(p)throw r}}}}function ct(e){return bt(e)||gt(e)||Ae(e)||pt()}function pt(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ae(e,a){if(e){if(typeof e=="string")return ke(e,a);var n={}.toString.call(e).slice(8,-1);return n==="Object"&&e.constructor&&(n=e.constructor.name),n==="Map"||n==="Set"?Array.from(e):n==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)?ke(e,a):void 0}}function gt(e){if(typeof Symbol<"u"&&e[Symbol.iterator]!=null||e["@@iterator"]!=null)return Array.from(e)}function bt(e){if(Array.isArray(e))return ke(e)}function ke(e,a){(a==null||a>e.length)&&(a=e.length);for(var n=0,u=Array(a);n<a;n++)u[n]=e[n];return u}var Le={name:"SelectButton",extends:ut,inheritAttrs:!1,emits:["change"],methods:{getOptionLabel:function(a){return this.optionLabel?se(a,this.optionLabel):a},getOptionValue:function(a){return this.optionValue?se(a,this.optionValue):a},getOptionRenderKey:function(a){return this.dataKey?se(a,this.dataKey):this.getOptionLabel(a)},isOptionDisabled:function(a){return this.optionDisabled?se(a,this.optionDisabled):!1},isOptionReadonly:function(a){if(this.allowEmpty)return!1;var n=this.isSelected(a);return this.multiple?n&&this.d_value.length===1:n},onOptionSelect:function(a,n,u){var _=this;if(!(this.disabled||this.isOptionDisabled(n)||this.isOptionReadonly(n))){var r=this.isSelected(n),f=this.getOptionValue(n),p;if(this.multiple)if(r){if(p=this.d_value.filter(function(m){return!me(m,f,_.equalityKey)}),!this.allowEmpty&&p.length===0)return}else p=this.d_value?[].concat(ct(this.d_value),[f]):[f];else{if(r&&!this.allowEmpty)return;p=r?null:f}this.writeValue(p,a),this.$emit("change",{originalEvent:a,value:p})}},isSelected:function(a){var n=!1,u=this.getOptionValue(a);if(this.multiple){if(this.d_value){var _=dt(this.d_value),r;try{for(_.s();!(r=_.n()).done;){var f=r.value;if(me(f,u,this.equalityKey)){n=!0;break}}}catch(p){_.e(p)}finally{_.f()}}}else n=me(this.d_value,u,this.equalityKey);return n}},computed:{equalityKey:function(){return this.optionValue?null:this.dataKey},dataP:function(){return Oe({invalid:this.$invalid})}},directives:{ripple:Pe},components:{ToggleButton:Te}},ft=["aria-labelledby","data-p"];function mt(e,a,n,u,_,r){var f=xe("ToggleButton");return d(),c("div",M({class:e.cx("root"),role:"group","aria-labelledby":e.ariaLabelledby},e.ptmi("root"),{"data-p":r.dataP}),[(d(!0),c(K,null,Z(e.options,function(p,m){return d(),ee(f,{key:r.getOptionRenderKey(p),modelValue:r.isSelected(p),onLabel:r.getOptionLabel(p),offLabel:r.getOptionLabel(p),disabled:e.disabled||r.isOptionDisabled(p),unstyled:e.unstyled,size:e.size,readonly:r.isOptionReadonly(p),onChange:function(L){return r.onOptionSelect(L,p,m)},pt:e.ptm("pcToggleButton")},Ve({_:2},[e.$slots.option?{name:"default",fn:z(function(){return[_e(e.$slots,"option",{option:p,index:m},function(){return[o("span",M({ref_for:!0},e.ptm("pcToggleButton").label),g(r.getOptionLabel(p)),17)]})]}),key:"0"}:void 0]),1032,["modelValue","onLabel","offLabel","disabled","unstyled","size","readonly","onChange","pt"])}),128))],16,ft)}Le.render=mt;function vt(){const e=$e(),a=We(),n=h(null),u=h([]),_=h(!1),r=h(!1),f=h([]),p=h([]),m=h(null),w=h(""),L=h(!1),O=h("cash"),N=h(0),B=h(null),D=h(""),U=h(!1),R=h(null),x=h(!1),q=De({orderType:"dine_in",tableNumber:"",customerName:""}),I=h(null),oe=te(()=>n.value?.grandTotal??0),G=te(()=>{if(O.value!=="cash")return 0;const s=N.value-oe.value;return s>=0?s:0}),j=te(()=>({id:a.currentUser?.userId??"",name:a.currentUser?.username}));function C(){return F(H.OrderService)}function W(){return F(H.PaymentService)}function J(){return F(H.ReceiptService)}function ae(){return F(H.ProductService)}function de(){return F(H.StoreService)}async function ce(){_.value=!0;try{const s=await de().getAll(!0);I.value=s[0]??null,p.value=await ae().getAll(!1).then(()=>[]);const{CategoryService:v}=await Be(async()=>{const{CategoryService:$}=await import("#entry").then(Ne=>Ne.bN);return{CategoryService:$}},[],import.meta.url),k=F(H.CategoryService);p.value=await k.getAll(!0),await Y()}catch(s){P(s)}finally{_.value=!1}}async function Y(){const s=await ae().getAll(!0);f.value=m.value?s.filter(v=>v.categoryId===m.value):s}async function pe(s){m.value=s,await Y()}const le=te(()=>{const s=w.value.toLowerCase();return s?f.value.filter(v=>v.name.toLowerCase().includes(s)||v.code.toLowerCase().includes(s)):f.value});function Q(){Object.assign(q,{orderType:"dine_in",tableNumber:"",customerName:""}),x.value=!0}async function X(){if(!I.value){e.add({severity:"warn",summary:"No Active Store",detail:"Please configure an active store first.",life:4e3});return}r.value=!0;try{n.value=await C().createOrder({storeId:I.value.id,orderType:q.orderType,tableNumber:q.tableNumber||void 0,customerName:q.customerName||void 0,cashierId:j.value.id}),u.value=[],x.value=!1}catch(s){P(s)}finally{r.value=!1}}async function ge(s){if(!n.value){Q();return}const v=u.value.find(k=>k.productId===s.id);if(v){await ie(v.id,v.quantity+1);return}r.value=!0;try{const k=await C().addItem({orderId:n.value.id,productId:s.id,quantity:1});n.value=k.order,u.value=await C().getItems(n.value.id)}catch(k){P(k)}finally{r.value=!1}}async function ie(s,v){if(n.value){if(v<=0){await re(s);return}r.value=!0;try{n.value=await C().updateItem({itemId:s,quantity:v}),u.value=await C().getItems(n.value.id)}catch(k){P(k)}finally{r.value=!1}}}async function re(s){if(n.value){r.value=!0;try{n.value=await C().removeItem(s),u.value=await C().getItems(n.value.id)}catch(v){P(v)}finally{r.value=!1}}}function be(){if(!n.value||n.value.grandTotal===0){e.add({severity:"warn",summary:"Empty Order",detail:"Add items before proceeding to payment.",life:3e3});return}N.value=n.value.grandTotal,O.value="cash",B.value=null,D.value="",U.value=!1,L.value=!0}async function T(){if(n.value){r.value=!0;try{const s=await W().processCashPayment({orderId:n.value.id,receivedAmount:N.value,cashierId:j.value.id});R.value=s.payment,n.value=s.order,u.value=[],L.value=!1,e.add({severity:"success",summary:"Payment Successful",detail:`Change: Rp ${G.value.toLocaleString("id-ID")}`,life:5e3})}catch(s){P(s)}finally{r.value=!1}}}async function fe(){if(n.value){r.value=!0;try{const s=await W().initiateQrisPayment({orderId:n.value.id,cashierId:j.value.id});B.value=s.payment.id,D.value=s.qrString,e.add({severity:"info",summary:"QRIS Ready",detail:"Ask customer to scan QR code.",life:3e3})}catch(s){P(s)}finally{r.value=!1}}}async function b(){if(B.value){r.value=!0;try{const s=await W().confirmQrisPayment({paymentId:B.value,confirmedBy:j.value.id});R.value=s.payment,n.value=s.order,u.value=[],U.value=!0,L.value=!1,e.add({severity:"success",summary:"QRIS Payment Confirmed",life:3e3})}catch(s){P(s)}finally{r.value=!1}}}async function l(s,v){try{const k=await C().getItems(s.id),$=await J().getConfig();return $.storeName=s.storeName??"",J().generateHtml({order:s,items:k,payment:v},$)}catch(k){return P(k),"<p>Receipt generation failed.</p>"}}async function i(s){if(!R.value)return;const v=await C().getItems(s).then(()=>n.value);if(!v||!R.value)return;const k=await l(v,R.value),$=window.open("","_blank","width=400,height=600");$&&($.document.write(k),$.document.close(),$.print())}function V(){n.value=null,u.value=[],R.value=null,B.value=null,D.value=""}function P(s){const v=s instanceof Se?s.message:"An unexpected error occurred";e.add({severity:"error",summary:"Error",detail:v,life:5e3}),s instanceof Se||console.error(s)}return{activeOrder:n,cartItems:u,isLoading:_,isProcessing:r,products:f,filteredProducts:le,categories:p,selectedCatId:m,productSearch:w,showPaymentDialog:L,paymentMethod:O,cashReceived:N,changeAmount:G,qrisPaymentId:B,qrisQrString:D,qrisConfirmed:U,lastPayment:R,activeStore:I,showNewOrderDialog:x,orderTypeForm:q,grandTotal:oe,initialize:ce,loadProducts:Y,selectCategory:pe,openNewOrderDialog:Q,startNewOrder:X,addToCart:ge,changeItemQty:ie,removeFromCart:re,openPayment:be,processCashPayment:T,initiateQrisPayment:fe,confirmQrisPayment:b,getReceiptHtml:l,printReceipt:i,clearOrder:V}}const yt={class:"pos-shell"},ht={class:"pos-products","aria-label":"Product selection"},_t={class:"pos-products__search"},kt={class:"pos-categories",role:"tablist","aria-label":"Product categories"},wt=["aria-selected"],St=["aria-selected","onClick"],Ct={key:0,class:"pos-grid-loading"},Pt={key:1,class:"pos-empty"},Ot={key:2,class:"pos-product-grid",role:"list"},It=["disabled","aria-label","onClick"],Tt={class:"pos-product-card__code"},At={class:"pos-product-card__name"},Lt={class:"pos-product-card__price"},Nt={class:"pos-product-card__stock"},qt={key:0,class:"stock-out"},Rt={key:1},xt={class:"pos-cart","aria-label":"Shopping cart"},Vt={class:"pos-cart__header"},$t={class:"pos-cart__title"},Bt={key:0},Dt={key:1},zt={key:0,class:"pos-cart__meta"},Qt={key:0},Et={key:1},Kt={class:"pos-cart__header-actions"},Ut={class:"pos-cart__items",role:"list"},jt={key:0,class:"pos-cart__empty"},Ft={class:"cart-item__info"},Ht={class:"cart-item__name"},Mt={class:"cart-item__price"},Gt={class:"cart-item__qty"},Wt={class:"cart-item__qty-value"},Jt={class:"cart-item__subtotal"},Yt={class:"pos-summary","aria-label":"Order summary"},Xt={class:"pos-summary__row"},Zt={key:0,class:"pos-summary__row pos-summary__row--discount"},en={key:1,class:"pos-summary__row"},tn={key:2,class:"pos-summary__row"},nn={class:"pos-summary__total"},on={class:"form-field"},an={key:0,class:"form-field"},ln={class:"form-field"},rn={class:"payment-dialog"},sn={class:"payment-dialog__method"},un={class:"payment-dialog__total"},dn={class:"payment-dialog__total-amount"},cn={class:"form-field"},pn={class:"payment-dialog__change"},gn={class:"payment-dialog__change-amount"},bn={class:"quick-amounts"},fn={key:0,class:"qris-initiate"},mn={key:1,class:"qris-display"},vn={class:"qris-box","aria-label":"QRIS QR Code"},yn={class:"qris-placeholder"},hn={class:"qris-placeholder__text"},_n=["innerHTML"],kn=ze({name:"PosPage",__name:"index",setup(e){const a=Qe(),{activeOrder:n,cartItems:u,isLoading:_,isProcessing:r,filteredProducts:f,categories:p,selectedCatId:m,productSearch:w,showPaymentDialog:L,paymentMethod:O,cashReceived:N,changeAmount:B,qrisPaymentId:D,qrisQrString:U,lastPayment:R,grandTotal:x,showNewOrderDialog:q,orderTypeForm:I,initialize:oe,selectCategory:G,openNewOrderDialog:j,startNewOrder:C,addToCart:W,changeItemQty:J,openPayment:ae,processCashPayment:de,initiateQrisPayment:ce,confirmQrisPayment:Y,getReceiptHtml:pe,clearOrder:le}=vt(),Q=h(!1),X=h("");Ee(R,async b=>{!b||!n.value||(X.value=await pe(n.value,b),Q.value=!0)});function ge(){Q.value=!1,le()}function ie(){const b=window.open("","_blank","width=400,height=600");b&&(b.document.write(X.value),b.document.close(),b.print())}function re(){a.require({message:"Clear the current order? This cannot be undone.",header:"Clear Order",icon:"pi pi-exclamation-triangle",accept:()=>le()})}const be=te(()=>{const b=x.value,l=[1e3,2e3,5e3,1e4,2e4,5e4,1e5],i=[];i.push(b);for(const V of l){const P=Math.ceil(b/V)*V;if(P>b&&!i.includes(P)&&i.push(P),i.length>=5)break}return i.slice(0,5)});function T(b){return`Rp ${b.toLocaleString("id-ID")}`}function fe(b){return b>=1e6?`${b/1e6}jt`:b>=1e3?`${b/1e3}rb`:String(b)}return Ke(()=>oe()),(b,l)=>(d(),c("div",yt,[o("section",ht,[o("div",_t,[y(t(Ge),null,{default:z(()=>[y(t(Me),{class:"pi pi-search"}),y(t(he),{modelValue:t(w),"onUpdate:modelValue":l[0]||(l[0]=i=>ue(w)?w.value=i:null),placeholder:"Search products...",class:"pos-products__search-input"},null,8,["modelValue"])]),_:1})]),o("div",kt,[o("button",{role:"tab","aria-selected":t(m)===null,class:E(["pos-cat-btn",{"pos-cat-btn--active":t(m)===null}]),onClick:l[1]||(l[1]=i=>t(G)(null))}," All ",10,wt),(d(!0),c(K,null,Z(t(p),i=>(d(),c("button",{key:i.id,role:"tab","aria-selected":t(m)===i.id,class:E(["pos-cat-btn",{"pos-cat-btn--active":t(m)===i.id}]),style:Ue({"--cat-color":i.color}),onClick:V=>t(G)(i.id)},[o("i",{class:E([i.icon,"pos-cat-btn__icon"]),"aria-hidden":"true"},null,2),ve(" "+g(i.name),1)],14,St))),128))]),t(_)?(d(),c("div",Ct,[...l[14]||(l[14]=[o("i",{class:"pi pi-spin pi-spinner"},null,-1),ve(" Loading products... ",-1)])])):t(f).length===0?(d(),c("div",Pt,[...l[15]||(l[15]=[o("i",{class:"pi pi-inbox"},null,-1),o("p",null,"No products found",-1)])])):(d(),c("div",Ot,[(d(!0),c(K,null,Z(t(f),i=>(d(),c("button",{key:i.id,class:E(["pos-product-card",{"pos-product-card--low-stock":i.stock<=i.minimumStock&&i.minimumStock>0}]),disabled:i.stock===0,role:"listitem","aria-label":`Add ${i.name} to cart`,onClick:V=>t(W)(i)},[o("span",Tt,g(i.code),1),o("span",At,g(i.name),1),o("span",Lt,g(T(i.sellingPrice)),1),o("span",Nt,[i.stock===0?(d(),c("span",qt,"Out of stock")):(d(),c("span",Rt,"Stok: "+g(i.stock),1))])],10,It))),128))]))]),o("section",xt,[o("div",Vt,[o("div",null,[o("h2",$t,[t(n)?(d(),c("span",Bt,g(t(n).orderNumber),1)):(d(),c("span",Dt,"New Order"))]),t(n)?(d(),c("p",zt,[ve(g(t(n).orderType==="dine_in"?"Dine In":"Take Away")+" ",1),t(n).tableNumber?(d(),c("span",Qt," · Table "+g(t(n).tableNumber),1)):A("",!0),t(n).customerName?(d(),c("span",Et," · "+g(t(n).customerName),1)):A("",!0)])):A("",!0)]),o("div",Kt,[y(t(S),{icon:"pi pi-plus",label:"New",size:"small",outlined:"",onClick:t(j)},null,8,["onClick"]),t(n)?(d(),ee(t(S),{key:0,icon:"pi pi-trash",size:"small",severity:"danger",text:"","aria-label":"Clear order",onClick:re})):A("",!0)])]),o("div",Ut,[t(u).length===0?(d(),c("div",jt,[...l[16]||(l[16]=[o("i",{class:"pi pi-shopping-cart","aria-hidden":"true"},null,-1),o("p",null,"Cart is empty",-1),o("p",{class:"pos-cart__empty-hint"},"Select products from the left panel",-1)])])):A("",!0),(d(!0),c(K,null,Z(t(u),i=>(d(),c("div",{key:i.id,class:"cart-item",role:"listitem"},[o("div",Ft,[o("p",Ht,g(i.productName),1),o("p",Mt,g(T(i.unitPrice))+" each",1)]),o("div",Gt,[y(t(S),{icon:"pi pi-minus",text:"",size:"small",disabled:t(r),"aria-label":"Decrease quantity",onClick:V=>t(J)(i.id,i.quantity-1)},null,8,["disabled","onClick"]),o("span",Wt,g(i.quantity),1),y(t(S),{icon:"pi pi-plus",text:"",size:"small",disabled:t(r),"aria-label":"Increase quantity",onClick:V=>t(J)(i.id,i.quantity+1)},null,8,["disabled","onClick"])]),o("span",Jt,g(T(i.subtotal)),1)]))),128))]),o("div",Yt,[o("div",Xt,[l[17]||(l[17]=o("span",null,"Subtotal",-1)),o("span",null,g(T(t(n)?.subtotal??0)),1)]),(t(n)?.discountAmount??0)>0?(d(),c("div",Zt,[l[18]||(l[18]=o("span",null,"Discount",-1)),o("span",null,"-"+g(T(t(n).discountAmount)),1)])):A("",!0),(t(n)?.taxAmount??0)>0?(d(),c("div",en,[o("span",null,"Tax ("+g(t(n)?.taxPercent)+"%)",1),o("span",null,g(T(t(n).taxAmount)),1)])):A("",!0),(t(n)?.serviceChargeAmount??0)>0?(d(),c("div",tn,[o("span",null,"Service ("+g(t(n)?.serviceChargePercent)+"%)",1),o("span",null,g(T(t(n).serviceChargeAmount)),1)])):A("",!0),o("div",nn,[l[19]||(l[19]=o("span",null,"TOTAL",-1)),o("span",null,g(T(t(x))),1)])]),y(t(S),{label:"Process Payment",icon:"pi pi-credit-card",class:"pos-pay-btn",disabled:t(u).length===0||t(r),loading:t(r),onClick:t(ae)},null,8,["disabled","loading","onClick"])]),y(t(ye),{visible:t(q),"onUpdate:visible":l[7]||(l[7]=i=>ue(q)?q.value=i:null),header:"New Order",style:{width:"380px"},modal:""},{footer:z(()=>[y(t(S),{label:"Cancel",text:"",onClick:l[6]||(l[6]=i=>q.value=!1)}),y(t(S),{label:"Start Order",loading:t(r),onClick:t(C)},null,8,["loading","onClick"])]),default:z(()=>[o("form",{class:"dialog-form",onSubmit:l[5]||(l[5]=je((...i)=>t(C)&&t(C)(...i),["prevent"]))},[o("div",on,[l[20]||(l[20]=o("label",null,"Order Type",-1)),y(t(Le),{modelValue:t(I).orderType,"onUpdate:modelValue":l[2]||(l[2]=i=>t(I).orderType=i),options:[{label:"Dine In",value:"dine_in"},{label:"Take Away",value:"take_away"}],"option-label":"label","option-value":"value"},null,8,["modelValue"])]),t(I).orderType==="dine_in"?(d(),c("div",an,[l[21]||(l[21]=o("label",{for:"table-no"},"Table Number",-1)),y(t(he),{id:"table-no",modelValue:t(I).tableNumber,"onUpdate:modelValue":l[3]||(l[3]=i=>t(I).tableNumber=i),placeholder:"e.g. T01"},null,8,["modelValue"])])):A("",!0),o("div",ln,[l[22]||(l[22]=o("label",{for:"cust-name"},"Customer Name",-1)),y(t(he),{id:"cust-name",modelValue:t(I).customerName,"onUpdate:modelValue":l[4]||(l[4]=i=>t(I).customerName=i),placeholder:"Optional"},null,8,["modelValue"])])],32)]),_:1},8,["visible"]),y(t(ye),{visible:t(L),"onUpdate:visible":l[12]||(l[12]=i=>ue(L)?L.value=i:null),header:"Process Payment",style:{width:"480px"},modal:""},{footer:z(()=>[y(t(S),{label:"Cancel",text:"",onClick:l[11]||(l[11]=i=>L.value=!1)}),t(O)==="cash"?(d(),ee(t(S),{key:0,label:"Confirm Cash Payment",icon:"pi pi-check",loading:t(r),disabled:t(N)<t(x),onClick:t(de)},null,8,["loading","disabled","onClick"])):t(O)==="qris"&&t(D)?(d(),ee(t(S),{key:1,label:"Confirm QRIS Paid",icon:"pi pi-check",severity:"success",loading:t(r),onClick:t(Y)},null,8,["loading","onClick"])):A("",!0)]),default:z(()=>[o("div",rn,[o("div",sn,[o("button",{class:E(["pay-method-btn",{"pay-method-btn--active":t(O)==="cash"}]),onClick:l[8]||(l[8]=i=>{O.value="cash",D.value=null,U.value=""})},[...l[23]||(l[23]=[o("i",{class:"pi pi-money-bill"},null,-1),o("span",null,"Cash",-1)])],2),o("button",{class:E(["pay-method-btn",{"pay-method-btn--active":t(O)==="qris"}]),onClick:l[9]||(l[9]=i=>O.value="qris")},[...l[24]||(l[24]=[o("i",{class:"pi pi-qrcode"},null,-1),o("span",null,"QRIS",-1)])],2)]),o("div",un,[l[25]||(l[25]=o("span",{class:"payment-dialog__total-label"},"Total Due",-1)),o("span",dn,g(T(t(x))),1)]),t(O)==="cash"?(d(),c(K,{key:0},[o("div",cn,[l[26]||(l[26]=o("label",{for:"cash-received"},"Cash Received (Rp)",-1)),y(t(He),{id:"cash-received",modelValue:t(N),"onUpdate:modelValue":l[10]||(l[10]=i=>ue(N)?N.value=i:null),min:t(x),locale:"id-ID",class:"cash-input"},null,8,["modelValue","min"])]),o("div",pn,[l[27]||(l[27]=o("span",null,"Change",-1)),o("span",gn,g(T(t(B))),1)]),o("div",bn,[(d(!0),c(K,null,Z(be.value,i=>(d(),ee(t(S),{key:i,label:fe(i),size:"small",outlined:"",onClick:V=>N.value=i},null,8,["label","onClick"]))),128))])],64)):t(O)==="qris"?(d(),c(K,{key:1},[t(D)?(d(),c("div",mn,[o("div",vn,[o("div",yn,[l[28]||(l[28]=o("i",{class:"pi pi-qrcode qris-placeholder__icon"},null,-1)),o("p",hn,g(t(U)),1),l[29]||(l[29]=o("p",{class:"qris-placeholder__hint"},"Ask customer to scan with any QRIS app",-1))])]),l[30]||(l[30]=o("p",{class:"qris-info"},"After customer scans and pays, confirm below.",-1))])):(d(),c("div",fn,[y(t(S),{label:"Generate QR Code",icon:"pi pi-qrcode",loading:t(r),onClick:t(ce)},null,8,["loading","onClick"])]))],64)):A("",!0)])]),_:1},8,["visible"]),y(t(ye),{visible:Q.value,"onUpdate:visible":l[13]||(l[13]=i=>Q.value=i),header:"Receipt",style:{width:"340px"},modal:""},{footer:z(()=>[y(t(S),{label:"Close",text:"",onClick:ge}),y(t(S),{label:"Print",icon:"pi pi-print",onClick:ie})]),default:z(()=>[o("div",{innerHTML:X.value,class:"receipt-preview"},null,8,_n)]),_:1},8,["visible"])]))}}),qn=Fe(kn,[["__scopeId","data-v-9790bf8d"]]);export{qn as default};
