import { Speak } from "./Voice";
import Resolve from "./Resolve";

const lists = [
  ["required_actions", "What to do"],
  ["missing_information", "What's missing"],
  ["clarifying_questions", "Questions for you"],
];

export default function Result({ data, goal, language }) {
  return (
    <section className="mt-10 space-y-8" aria-live="polite">
      <div className="card">
        <h2 className="text-2xl font-semibold">{data.goal_title}</h2>
        <p className="mt-2 text-indigo-200">{data.goal_description}</p>
        <p className="mt-2"><strong>Done means:</strong> {data.desired_outcome}</p>
      </div>
      <div className="card !bg-[#3033a3]">
        <h3 className="pixel !text-[#ffb052] uppercase">Why you're stuck: {data.friction.type}</h3>
        {data.friction.evidence && <p className="mt-2 italic">You said: “{data.friction.evidence}”</p>}
        <p className="mt-2 text-indigo-200">{data.friction.reason}</p>
        {data.prism_type && (
          <p className="pixel mt-2">
            SARVAM PRISM: {data.prism_type.toUpperCase()} ({Math.round(data.prism_probability * 100)}%)
          </p>
        )}
        <p className="mt-3 font-semibold">{data.friction.question}</p>
        <Speak text={data.friction.question} language={language} />
      </div>
      {data.remembered && (
        <div className="card">
          <p className="pixel">REMEMBERED FROM BEFORE</p>
          <p className="mt-2 whitespace-pre-wrap">{data.remembered}</p>
        </div>
      )}
      <Resolve goal={goal} language={language} question={data.friction.question} />
      {lists.map(([key, title]) => data[key].length > 0 && (
        <div key={key} className="card">
          <h3 className="pixel uppercase">{title}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data[key].map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}
