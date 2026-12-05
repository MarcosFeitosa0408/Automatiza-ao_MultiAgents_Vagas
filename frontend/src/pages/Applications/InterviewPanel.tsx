import RobotStatus from "../../components/RobotStatus";
import { useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { generateInterviewPlan, evaluateInterviewAnswer } from "../../api/interview";
import type { InterviewPlan, InterviewFeedback, InterviewQuestion } from "../../api/interview";

type InterviewPanelProps = {
  applicationId: string;
};

const stages = [
  { label: "Treino geral", categories: null, tip: "Pratique diferentes tipos de pergunta da vaga." },
  { label: "Triagem", categories: ["Apresentação"], tip: "Prepare um resumo da sua trajetória e confirme os requisitos básicos da vaga." },
  { label: "Conversa com recrutador", categories: ["Apresentação", "Comportamental", "Perguntas ao recrutador"], tip: "Explique o que motivou sua candidatura e prepare suas dúvidas sobre as próximas etapas." },
  { label: "Entrevista com gestor", categories: ["Apresentação", "Comportamental", "Técnica", "Perguntas ao recrutador"], tip: "Mostre como você trabalhou com a equipe e explique sua contribuição pessoal." },
  { label: "Entrevista técnica", categories: ["Técnica", "Exercício prático"], tip: "Explique seu raciocínio, as alternativas que considerou e como verificaria o resultado." },
  { label: "Estudo de caso", categories: ["Exercício prático"], tip: "Comece pelas premissas do caso e explique como validaria sua proposta." },
  { label: "Apresentação de projetos", categories: ["Comportamental", "Técnica", "Exercício prático"], tip: "Escolha um projeto real e explique seu papel, as decisões que tomou e o que aprendeu." },
  { label: "Dinâmica", categories: ["Comportamental", "Exercício prático"], tip: "Pratique explicar como dividiria tarefas, ouviria o grupo e tomaria decisões em conjunto." },
  { label: "Entrevista comportamental", categories: ["Comportamental"], tip: "Quando fizer sentido, use STAR para organizar a situação, a tarefa, a ação e o resultado." },
  { label: "Etapas finais", categories: ["Apresentação", "Perguntas ao recrutador"], tip: "Prepare dúvidas sobre responsabilidades, expectativas e próximos passos." },
];

type Attempt = { answer: string; feedback: InterviewFeedback };

function questionKey(question: InterviewQuestion): string {
  return JSON.stringify([question.question_id, question.question]);
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.detail && typeof error.detail === "object") {
      const body = error.detail as Record<string, unknown>;

      if (typeof body.message === "string") return body.message;
      if (typeof body.detail === "string") return body.detail;
    }

    return "Não foi possível preparar a entrevista. Confira o perfil e a vaga.";
  }

  return "Não foi possível conectar ao servidor.";
}

export default function InterviewPanel({
  applicationId,
}: InterviewPanelProps) {
  const [plan, setPlan] = useState<InterviewPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const submitting = useRef(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [notes, setNotes] = useState("");
  const [attempts, setAttempts] = useState<Record<string, Attempt[]>>({});
  const [feedback, setFeedback] = useState<Record<string, InterviewFeedback>>({});
  const [evaluating, setEvaluating] = useState<string | null>(null);
  const [evaluationErrors, setEvaluationErrors] = useState<Record<string, string>>({});

  const stage = stages[stageIndex];
  const questions = plan?.questions.filter((item) => !stage.categories || stage.categories.includes(item.category)) ?? [];
  const question = questions[questionIndex];
  const key = question ? questionKey(question) : "";
  const answer = answers[key] ?? "";
  const currentFeedback = feedback[key];
  const questionAttempts = attempts[key] ?? [];
  const busy = loading || evaluating !== null;
  const answerId = `answer-${applicationId}`;

  async function evaluate() {
    if (!question || !answer.trim() || submitting.current) return;
    submitting.current = true;
    setEvaluating(key);
    setEvaluationErrors({});
    try {
      const result = await evaluateInterviewAnswer(applicationId, question.question_id, answer);
      setFeedback((current) => ({ ...current, [key]: result }));
      setAttempts((current) => ({ ...current, [key]: [...(current[key] ?? []), { answer, feedback: result }] }));
    } catch (cause) {
      setEvaluationErrors({ [key]: describeError(cause) });
    } finally {
      submitting.current = false;
      setEvaluating(null);
    }
  }

  async function generate() {
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setError(null);

    try {
      const result = await generateInterviewPlan(applicationId);
      setPlan(result);
      setQuestionIndex(0);
      setFeedback({});
      setEvaluationErrors({});
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="interview-panel">
      <button
        className="secondary-button"
        type="button"
        onClick={generate}
        disabled={loading || evaluating !== null}
      >
        {loading ? "Preparando..." : "Preparar entrevista"}
      </button>

      {loading && <RobotStatus working message="Preparando seu roteiro…" />}
      {error && <p role="alert">{error}</p>}

      {plan && !loading && !error && <RobotStatus message="Roteiro pronto. Vamos praticar!" />}
      {plan && (
        <details open>
          <summary>Treino para {plan.job_title}</summary>

          <div className="interview-content">
            <h3>Preparação para entrevista</h3>
            <p>{plan.job_title} · {plan.company}</p>
            <p>
              Este é um treino. A nota avalia a estrutura da resposta.
              A correção técnica e a aprovação na seleção ficam fora da avaliação.
              O servidor recebe a resposta ao clicar em Avaliar resposta, sem armazená-la.
              Anotações, respostas e tentativas ficam nesta sessão até você sair ou recarregar a página.
            </p>

            <p>
              <label>
                Etapa do treino{" "}
                <select value={stageIndex} disabled={busy} onChange={(event) => {
                  setStageIndex(Number(event.target.value));
                  setQuestionIndex(0);
                }}>
                  {stages.map((option, index) => <option key={option.label} value={index}>{option.label}</option>)}
                </select>
              </label>
            </p>
            <p>{stage.tip}</p>
            <details>
              <summary>Instruções recebidas da empresa</summary>
              <label htmlFor={`interview-notes-${applicationId}`}>Anote as instruções e consulte durante o treino (opcional)</label>
              <textarea id={`interview-notes-${applicationId}`} rows={3} maxLength={2000}
                value={notes} onChange={(event) => setNotes(event.target.value)} />
            </details>
            <details>
              <summary>Como se preparar para a vaga</summary>
              <ul>
                {plan.preparation_notes.map((note, index) => <li key={index}>{note}</li>)}
              </ul>
            </details>

            {question ? (
              <section className="interview-question">
                <p aria-live="polite">Pergunta {questionIndex + 1} de {questions.length} · {question.category}</p>
                <label htmlFor={answerId}>{questionIndex + 1}. {question.question}</label>
                <ul>
                  {question.guidance.map((guidance, position) => <li key={position}>{guidance}</li>)}
                </ul>
                <textarea
                  id={answerId}
                  rows={6}
                  maxLength={6000}
                  disabled={busy}
                  placeholder="Escreva sua resposta para praticar..."
                  value={answer}
                  onChange={(event) => {
                    setAnswers((current) => ({ ...current, [key]: event.target.value }));
                    setFeedback((current) => {
                      const next = { ...current };
                      delete next[key];
                      return next;
                    });
                    setEvaluationErrors({});
                  }}
                />
                <button className="secondary-button" type="button"
                  disabled={busy || !answer.trim() || Boolean(currentFeedback)} onClick={evaluate}>
                  {evaluating === key ? "Avaliando..." : "Avaliar resposta"}
                </button>
                {evaluating === key && <RobotStatus working message="Analisando a estrutura da resposta…" />}
                {evaluationErrors[key] && <p role="alert">{evaluationErrors[key]}</p>}
                {currentFeedback && <div role="status">
                  <RobotStatus message="Análise concluída!" />
                  <h4>Nota de estrutura: {currentFeedback.score}/100</h4>
                  <ul>{currentFeedback.criteria.map((criterion) => (
                    <li key={criterion.name}><strong>{criterion.name} ({criterion.score}/{criterion.maximum})</strong> — {criterion.guidance}</li>
                  ))}</ul>
                  <p>{currentFeedback.limitation}</p>
                  <p>Edite a resposta e avalie novamente para tentar outra vez. Use experiências e resultados reais.</p>
                </div>}
                {questionAttempts.length > 0 && <details key={key}>
                  <summary>Histórico desta pergunta ({questionAttempts.length})</summary>
                  <ol>
                    {questionAttempts.map((attempt, index) => (
                      <li key={index}>
                        <p><strong>Tentativa {index + 1} · {attempt.feedback.score}/100</strong></p>
                        <p>{attempt.answer}</p>
                        <ul>{attempt.feedback.criteria.map((criterion) => (
                          <li key={criterion.name}>{criterion.guidance}</li>
                        ))}</ul>
                      </li>
                    ))}
                  </ol>
                </details>}
                {questions.length > 1 && <p>
                  <button className="secondary-button" type="button" disabled={busy || questionIndex === 0}
                    onClick={() => setQuestionIndex(questionIndex - 1)}>Pergunta anterior</button>
                  {" "}
                  <button className="secondary-button" type="button" disabled={busy || questionIndex + 1 === questions.length}
                    onClick={() => setQuestionIndex(questionIndex + 1)}>Próxima pergunta</button>
                </p>}
              </section>
            ) : <p role="status">Este roteiro não tem perguntas para a etapa selecionada. Escolha outra etapa ou volte ao treino geral.</p>}
          </div>
        </details>
      )}
    </div>
  );
}
