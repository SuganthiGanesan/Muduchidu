const lists = [
  ["required_actions", "What to do"],
  ["missing_information", "What's missing"],
  ["clarifying_questions", "Questions for you"],
];

export default function Result({ data }) {
  return (
    <section className="mt-10 space-y-6" aria-live="polite">
      <div className="border-l-4 border-violet-500 pl-4">
        <h2 className="text-2xl font-semibold">{data.goal_title}</h2>
        <p className="mt-2 text-indigo-200">{data.goal_description}</p>
        <p className="mt-2"><strong>Done means:</strong> {data.desired_outcome}</p>
      </div>
      {lists.map(([key, title]) => data[key].length > 0 && (
        <div key={key}>
          <h3 className="font-semibold text-violet-300">{title}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data[key].map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}
