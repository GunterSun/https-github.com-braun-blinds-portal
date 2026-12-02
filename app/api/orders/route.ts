import { and, desc, eq, sql } from "drizzle-orm";
import { getCustomerSession } from "../../customer-auth";
import { getDb } from "../../../db";
import { erpOrderItems, erpOrders, factoryPos } from "../../../db/erp-core-schema";
import { customerOrders, invoiceSequences } from "../../../db/schema";
import { canCreateOrders, createSecureJsonResponse } from "../../../lib/erp-rbac";
import {
  loadServerPricingRules,
  resolveErpAuthUser,
  resolveLockedCustomerDiscountRate,
} from "../../../lib/erp-server-pricing";
import { calculateLockedPricing, type PricingCalculationInput } from "../../../lib/pricing-engine";
import { Z_SERIES_CATALOG } from "../../z-series-data";

type OrderLine={room?:string;itemId?:string;width?:number;height?:number;quantity?:number;mount?:string;motorized?:boolean;remoteQuantity?:number};
const ORDER_NOTIFICATION_EMAIL="sundagang91709@gmail.com";

async function sendOrderNotification(details:{
  orderNumber:string;customerEmail:string;companyName:string;contactName:string;
  projectName:string;windowCount:number;retailTotal:number;wholesaleTotal:number;discountPercent:number;
}){
  try{
    const payload=new URLSearchParams({
      _subject:`New wholesale order saved: ${details.orderNumber}`,
      _template:"table",
      _captcha:"false",
      order_number:details.orderNumber,
      customer_company:details.companyName||"—",
      customer_contact:details.contactName||"—",
      customer_email:details.customerEmail,
      project_name:details.projectName||"—",
      windows:String(details.windowCount),
      retail_total:`$${details.retailTotal.toFixed(2)}`,
      customer_discount:`${details.discountPercent}%`,
      wholesale_total:`$${details.wholesaleTotal.toFixed(2)}`,
      saved_at:new Date().toLocaleString("en-US",{timeZone:"America/Los_Angeles"}),
    });
    const response=await fetch(`https://formsubmit.co/ajax/${ORDER_NOTIFICATION_EMAIL}`,{
      method:"POST",
      headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},
      body:payload.toString(),
    });
    return response.ok;
  }catch(error){
    console.error("Order notification email failed",error);
    return false;
  }
}

function calculateOrder(incoming:OrderLine[],discountPercent:number){
  if(!incoming.length) throw new Error("请至少添加一个窗户 / Add at least one window");
  const items=incoming.map((line,index)=>{
    const product=Z_SERIES_CATALOG.find(item=>item.id===line.itemId);
    if(!product) throw new Error(`产品目录未配置或第 ${index+1} 行产品无效 / Product catalog unavailable or invalid item`);
    const quantity=Math.max(1,Math.floor(Number(line.quantity)||1));
    const width=Math.max(0,Number(line.width)||0);
    const height=Math.max(0,Number(line.height)||0);
    const areaSqM=Math.max(1,width*height*0.00064516);
    const baseUnitRetail=Math.round(product.retail*areaSqM*100)/100;
    const baseLineRetail=Math.round(baseUnitRetail*quantity*100)/100;
    const motorized=Boolean(line.motorized);
    const motorQuantity=motorized?quantity:0;
    const remoteQuantity=Math.max(0,Math.floor(Number(line.remoteQuantity)||0));
    const motorTotal=motorQuantity*50;
    const remoteTotal=remoteQuantity*10;
    const addOnTotal=motorTotal+remoteTotal;
    const lineRetail=Math.round((baseLineRetail+addOnTotal)*100)/100;
    const lineWholesale=Math.round((baseLineRetail*(1-discountPercent/100)+addOnTotal)*100)/100;
    return {room:String(line.room??""),itemId:product.id,fabricCode:product.fabricCode,productCode:product.productCode,
      system:product.system,style:product.style,structure:product.structure,construction:product.construction,
      width,height,areaSqM:Math.round(areaSqM*1000)/1000,quantity,mount:String(line.mount??"Inside"),
      retailRatePerSqM:product.retail,baseUnitRetail,baseLineRetail,motorized,motorBrand:motorized?"AOK":"",
      motorQuantity,motorTotal,remoteQuantity,remoteTotal,addOnTotal,lineRetail,lineWholesale};
  });
  const retailTotal=Math.round(items.reduce((sum,item)=>sum+item.lineRetail,0)*100)/100;
  const wholesaleTotal=Math.round(items.reduce((sum,item)=>sum+item.lineWholesale,0)*100)/100;
  return {items,retailTotal,wholesaleTotal};
}

export async function GET(){
  const customer=await getCustomerSession();
  if(!customer) return Response.json({error:"Unauthorized"},{status:401});
  const db=await getDb();
  const orders=await db.select().from(customerOrders).where(eq(customerOrders.customerEmail,customer.email)).orderBy(desc(customerOrders.createdAt)).limit(30);
  return Response.json({orders});
}

export async function POST(request:Request){
  let body: Record<string, unknown>;
  try{
    body = (await request.json()) as Record<string, unknown>;
  }catch{
    return Response.json({error:"Invalid JSON body"},{status:400});
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const isErpPricingOrder =
    body.payment_method !== undefined ||
    rawItems.some((item) => item && typeof item === "object" && "fabric_code" in item);

  if (isErpPricingOrder) {
    const erpUser = await resolveErpAuthUser();
    if (!erpUser) {
      return createSecureJsonResponse({ error: "Authentication required" }, null, { status: 401 });
    }
    if (!canCreateOrders(erpUser)) {
      return createSecureJsonResponse({ error: "Forbidden: role cannot create orders" }, erpUser, {
        status: 403,
      });
    }

    const customerId =
      erpUser.role === "customer"
        ? (erpUser.linked_entity_id ?? erpUser.id)
        : Number(body.customer_id);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      return createSecureJsonResponse({ error: "Valid customer_id is required" }, erpUser, {
        status: 400,
      });
    }

    const [rules, lockedDiscountRate] = await Promise.all([
      loadServerPricingRules(),
      resolveLockedCustomerDiscountRate(customerId),
    ]);

    let calculated;
    try {
      // Strictly ignore any client-sent discount_rate, cc_surcharge_amount, or grand_total_usd
      calculated = calculateLockedPricing(
        {
          items: rawItems as PricingCalculationInput["items"],
          payment_method: String(body.payment_method ?? "zelle"),
          tax_usd: body.tax_usd !== undefined ? Number(body.tax_usd) : 0,
          shipping_usd: body.shipping_usd !== undefined ? Number(body.shipping_usd) : 0,
        },
        rules,
        lockedDiscountRate,
      );
    } catch (error) {
      return createSecureJsonResponse(
        { error: error instanceof Error ? error.message : "Invalid order payload" },
        erpUser,
        { status: 400 },
      );
    }

    const orderNo = `BRN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const db = getDb();
    const [createdOrder] = await db
      .insert(erpOrders)
      .values({
        orderNo,
        customerId,
        discountRate: calculated.discount_rate,
        subtotalUsd: calculated.subtotal_usd,
        taxUsd: calculated.tax_usd,
        shippingUsd: calculated.shipping_usd,
        paymentMethod: calculated.payment_method,
        ccSurchargeRate: calculated.cc_surcharge_rate,
        ccSurchargeAmount: calculated.cc_surcharge_amount,
        grandTotalUsd: calculated.grand_total_usd,
        overallStatus: "quoted",
        createdBy: erpUser.id,
      })
      .returning();

    const insertedItems = await db
      .insert(erpOrderItems)
      .values(
        calculated.items.map((item) => ({
          orderId: createdOrder.id,
          roomLabel: item.room_label,
          fabricCode: item.fabric_code,
          widthIn: item.width_in,
          heightIn: item.height_in,
          controlType: item.control_type,
          assignedFactoryId: item.assigned_factory_id,
          itemPriceUsd: item.item_price_usd,
          itemCostRmb: item.item_cost_rmb,
        })),
      )
      .returning();

    // Auto-split items by assigned_factory_id into separate factory_pos
    const payableByFactory = new Map<number, number>();
    for (const item of insertedItems) {
      if (item.assignedFactoryId !== null && item.assignedFactoryId > 0) {
        const prev = payableByFactory.get(item.assignedFactoryId) || 0;
        payableByFactory.set(
          item.assignedFactoryId,
          Math.round((prev + Number(item.itemCostRmb || 0)) * 100) / 100,
        );
      }
    }

    const createdPos =
      payableByFactory.size > 0
        ? await db
            .insert(factoryPos)
            .values(
              Array.from(payableByFactory.entries()).map(([factoryId, payableRmb]) => ({
                poNo: `PO-${orderNo}-F${factoryId}`,
                orderId: createdOrder.id,
                factoryId,
                factoryPayableRmb: payableRmb,
                status: "Accepted" as const,
              })),
            )
            .returning()
        : [];

    return createSecureJsonResponse(
      {
        order: {
          id: createdOrder.id,
          order_no: createdOrder.orderNo,
          customer_id: createdOrder.customerId,
          discount_rate: createdOrder.discountRate,
          subtotal_usd: createdOrder.subtotalUsd,
          tax_usd: createdOrder.taxUsd,
          shipping_usd: createdOrder.shippingUsd,
          payment_method: createdOrder.paymentMethod,
          cc_surcharge_rate: createdOrder.ccSurchargeRate,
          cc_surcharge_amount: createdOrder.ccSurchargeAmount,
          grand_total_usd: createdOrder.grandTotalUsd,
          overall_status: createdOrder.overallStatus,
          total_cost_rmb: calculated.total_cost_rmb,
        },
        items: insertedItems.map((it) => ({
          id: it.id,
          order_id: it.orderId,
          room_label: it.roomLabel,
          fabric_code: it.fabricCode,
          width_in: it.widthIn,
          height_in: it.heightIn,
          control_type: it.controlType,
          assigned_factory_id: it.assignedFactoryId,
          item_price_usd: it.itemPriceUsd,
          item_cost_rmb: it.itemCostRmb,
        })),
        factory_pos: createdPos.map((po) => ({
          id: po.id,
          po_no: po.poNo,
          order_id: po.orderId,
          factory_id: po.factoryId,
          factory_payable_rmb: po.factoryPayableRmb,
          status: po.status,
          updated_at: po.updatedAt,
        })),
      },
      erpUser,
      { status: 201 },
    );
  }

  const customer=await getCustomerSession();
  if(!customer||customer.status!=="active") return Response.json({error:"Unauthorized"},{status:401});
  const incoming=rawItems as OrderLine[];
  let priced;
  try{priced=calculateOrder(incoming,customer.discountPercent);}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Invalid order"},{status:400});}
  const {items,retailTotal,wholesaleTotal}=priced;
  const orderNumber=`Z-${new Date().toISOString().slice(0,10).replaceAll("-","")}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
  const db=await getDb();
  const [order]=await db.insert(customerOrders).values({
    orderNumber,customerEmail:customer.email,projectName:String(body.projectName??""),
    itemsJson:JSON.stringify(items),retailTotal,wholesaleTotal,discountPercent:customer.discountPercent,
  }).returning();
  const notificationSent=await sendOrderNotification({
    orderNumber,customerEmail:customer.email,companyName:customer.companyName,
    contactName:customer.contactName,projectName:String(body.projectName??""),
    windowCount:items.length,retailTotal,wholesaleTotal,discountPercent:customer.discountPercent,
  });
  return Response.json({order,notificationSent},{status:201});
}

export async function PATCH(request:Request){
  const customer=await getCustomerSession();
  if(!customer||customer.status!=="active") return Response.json({error:"Unauthorized"},{status:401});
  const body=await request.json() as {id?:number;projectName?:string;items?:OrderLine[];action?:"save"|"confirm"};
  const id=Number(body.id);
  if(!Number.isInteger(id)||id<=0) return Response.json({error:"Invalid order ID"},{status:400});
  const db=await getDb();
  const [existing]=await db.select().from(customerOrders).where(and(eq(customerOrders.id,id),eq(customerOrders.customerEmail,customer.email))).limit(1);
  if(!existing) return Response.json({error:"Order not found"},{status:404});
  if(existing.status==="confirmed") return Response.json({error:"订单已确认，不能再修改 / Confirmed orders cannot be changed"},{status:409});

  if(body.action==="confirm"){
    const confirmedAt=new Date().toISOString();
    await db.insert(invoiceSequences).values({id:1,lastNumber:0}).onConflictDoNothing();
    const [sequence]=await db.update(invoiceSequences).set({
      lastNumber:sql`${invoiceSequences.lastNumber} + 1`,
      updatedAt:confirmedAt,
    }).where(eq(invoiceSequences.id,1)).returning({lastNumber:invoiceSequences.lastNumber});
    if(!sequence||sequence.lastNumber>99999){
      return Response.json({error:"Invoice 编号已达到上限 / Invoice number limit reached"},{status:409});
    }
    const invoiceNumber=String(sequence.lastNumber).padStart(5,"0");
    const [order]=await db.update(customerOrders).set({status:"confirmed",confirmedAt,invoiceNumber})
      .where(eq(customerOrders.id,id)).returning();
    await sendOrderNotification({
      orderNumber:`${existing.orderNumber} (CONFIRMED / 已确认)`,customerEmail:customer.email,
      companyName:customer.companyName,contactName:customer.contactName,projectName:existing.projectName,
      windowCount:(JSON.parse(existing.itemsJson) as unknown[]).length,retailTotal:existing.retailTotal,
      wholesaleTotal:existing.wholesaleTotal,discountPercent:existing.discountPercent,
    });
    return Response.json({order});
  }

  const incoming=Array.isArray(body.items)?body.items:[];
  let priced;
  try{priced=calculateOrder(incoming,customer.discountPercent);}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Invalid order"},{status:400});}
  const [order]=await db.update(customerOrders).set({
    projectName:String(body.projectName??""),itemsJson:JSON.stringify(priced.items),
    retailTotal:priced.retailTotal,wholesaleTotal:priced.wholesaleTotal,
    discountPercent:customer.discountPercent,
  }).where(eq(customerOrders.id,id)).returning();
  return Response.json({order});
}

export async function DELETE(request:Request){
  const customer=await getCustomerSession();
  if(!customer||customer.status!=="active") return Response.json({error:"Unauthorized"},{status:401});
  const body=await request.json() as {id?:number};
  const id=Number(body.id);
  if(!Number.isInteger(id)||id<=0) return Response.json({error:"Invalid order ID"},{status:400});
  const db=await getDb();
  const [existing]=await db.select().from(customerOrders)
    .where(and(eq(customerOrders.id,id),eq(customerOrders.customerEmail,customer.email))).limit(1);
  if(!existing) return Response.json({error:"Order not found"},{status:404});
  if(existing.status==="confirmed"){
    return Response.json({error:"已确认订单属于财务记录，不能删除 / Confirmed orders cannot be deleted"},{status:409});
  }
  await db.delete(customerOrders).where(and(eq(customerOrders.id,id),eq(customerOrders.customerEmail,customer.email)));
  return Response.json({deleted:true,id});
}
