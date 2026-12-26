import React from "react";
import { motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { Art } from "./shared";
import "./leaderboard.css";
export default function Podium({ rows, privateBoard = false }) {
  return (
    <div className="ice-podium">
      {rows.slice(0, 3).map((row, i) => (
        <motion.div
          layout
          key={row.id}
          className={"place metal-" + row.rank + " step-" + i}
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", damping: 22, stiffness: 170 }}
        >
          <div className="cup">
            {row.rank === 1 && (
              <>
                <Sparkles size={20} />
                <Art id={2} size={42} />
              </>
            )}
            <Art id={0} size={80} />
          </div>
          <div className="plinth">
            <b>#{row.rank}</b>
            <strong>{row.name}</strong>
            <span>
              {privateBoard
                ? row.wins +
                  " won · " +
                  row.votes +
                  (row.votes === 1 ? " vote" : " votes")
                : row.points.toLocaleString() +
                  (row.points === 1 ? " participant" : " participants")}
            </span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
