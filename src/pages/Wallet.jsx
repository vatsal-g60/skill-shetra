import PageLink from "../components/PageLink";
import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { supabase } from "../lib/supabase";
import { paymentNotice, transactionLabel } from "../lib/paymentCopy";

const pageSize = 20;

export default function Wallet() {
  const { currentUser, data } = useApp();
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const userId = currentUser.id;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [wallet, history] = await Promise.all([
          supabase.from("wallets").select("available_tokens, escrow_tokens").eq("user_id", userId).single(),
          supabase.from("transactions").select("id, order_id, type, amount_tokens, balance_after, description, created_at")
            .eq("user_id", userId).order("created_at", { ascending: false }).order("id", { ascending: false })
            .range(page * pageSize, (page + 1) * pageSize),
        ]);
        if (wallet.error || history.error) throw wallet.error || history.error;
        if (active) setResult({ page, attempt, wallet: wallet.data, rows: history.data });
      } catch {
        if (active) setResult({ page, attempt, error: true });
      }
    }
    load();
    return () => { active = false; };
  }, [userId, page, attempt]);

  const loading = result?.page !== page || result?.attempt !== attempt;
  return (
    <main className="page-container wallet">
      <h1 className="page-title">My wallet</h1>
      <p style={{ marginBottom: 20 }}><PageLink page="payments">How payments and refunds work</PageLink></p>
      {loading ? <p role="status">Loading wallet…</p> : result.error ? (
        <div role="alert"><p>Wallet activity could not be loaded.</p>
          <button className="btn-outline" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </div>
      ) : (
        <>
          <div className="wallet-balances">
            <div className="card"><h2>Available</h2><p>{result.wallet.available_tokens} tokens</p></div>
            <div className="card"><h2>Committed to orders</h2><p>{result.wallet.escrow_tokens} tokens</p></div>
          </div>
          <h2>Transaction history</h2>
          {result.rows.length === 0 && <p>No transactions on this page.</p>}
          <ul className="wallet-history">
            {result.rows.slice(0, pageSize).map(row => {
              const order = data.orders.find(item => item.id === row.order_id);
              return <li className="card" key={row.id}>
                <strong>{transactionLabel(row.type)} · {row.amount_tokens} tokens</strong>
                <p>{paymentNotice(row.description || '')}</p>
                <p>{new Date(row.created_at).toLocaleString()} · Available afterward: {row.balance_after}</p>
                {row.order_id && <PageLink page="order-detail" id={row.order_id}>View order{order && " · " + order.serviceTitle}</PageLink>}
              </li>;
            })}
          </ul>
          {page > 0 && <button className="btn-outline" onClick={() => setPage(page - 1)}>Newer transactions</button>}
          {result.rows.length > pageSize && <button className="btn-outline" onClick={() => setPage(page + 1)}>Older transactions</button>}
        </>
      )}
    </main>
  );
}
