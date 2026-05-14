import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function generateQuestion(
  topic: string,
  subject: string,
  historyContext: string
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 500,
    messages: [
      {
        role: 'user',
        content: `You are an expert technical interviewer. Generate a challenging interview question for someone preparing for interviews.

Topic: ${topic}
Subject: ${subject}

${historyContext}

Requirements:
- Generate ONE interview question only (no preamble or explanation)
- The question should be practical and test real understanding
- If the user has previous attempts, target their identified gaps or increase difficulty
- Make it specific and answerable in 2-3 paragraphs
- Format: Plain text question only

Generate the question:`,
      },
    ],
  });

  const content = response.choices[0].message.content;
  if (content) {
    return content.trim();
  }
  throw new Error('No content in OpenAI response');
}

export interface AnswerFeedback {
  strengths: string[];
  gaps: string[];
  score: number;
  suggestion: string;
}

export async function generatePerfectAnswer(question: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: `You are an expert technical interviewer. Provide the ideal/perfect answer to this interview question.

Question: "${question}"

Requirements:
- Provide a comprehensive, well-structured answer
- Cover all important aspects of the topic
- Use clear explanations with relevant examples
- Format: Plain text answer only (no preamble or explanation)

Provide the perfect answer:`,
        },
      ],
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }
    return content.trim();
  } catch (error) {
    if (error instanceof Error) {
      console.error('OpenAI API error generating perfect answer:', error.message);
      throw error;
    }
    throw new Error('Unknown error while generating perfect answer');
  }
}

export async function generateLearningPath(
  topic: string,
  userPrompt: string
): Promise<Array<{ title: string; description: string; content: string; subsections: Array<{ title: string; content: string }> }>> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 4000,
      messages: [
        {
          role: 'user',
          content: `You are an expert learning path designer. Create a comprehensive, in-depth learning path for the following topic.

Topic: "${topic}"
User's Learning Goal/Focus: "${userPrompt}"

Generate 3-4 main learning sections that build on each other. For each section, provide:
1. A clear, descriptive title
2. A brief overview (1-2 sentences)
3. Comprehensive main content (3-5 detailed paragraphs with explanations and real-world context)
4. 2-3 subsections with titles and detailed content including practical examples, code samples, or case studies

Return as JSON array with this structure (return ONLY valid JSON, no other text):
[
  {
    "title": "Section Title",
    "description": "What this section covers and why it matters",
    "content": "Very detailed main content with comprehensive explanations, context, and foundational concepts. This should be 3-5 paragraphs explaining the core concepts, theory, and background.",
    "subsections": [
      {
        "title": "Subsection Title with Practical Focus",
        "content": "Highly detailed content with concrete examples, code samples, case studies, or step-by-step explanations. Include real-world applications and practical scenarios."
      }
    ]
  }
]

Requirements:
- Main content should be 3-5 substantial paragraphs (not brief)
- Each subsection should have detailed, practical content with examples
- Include code snippets, pseudocode, or concrete examples where applicable
- For each concept, explain the WHY, not just the WHAT
- Content should reference best practices and common pitfalls
- Make sections progressive and interconnected
- Focus on depth and understanding, not breadth
- Include real-world applications and use cases
- Suitable for interactive Q&A (user can ask follow-up questions)`,
        },
      ],
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    try {
      // Remove markdown code blocks if present
      let jsonString = content.trim();
      if (jsonString.startsWith('```json')) {
        jsonString = jsonString.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonString.startsWith('```')) {
        jsonString = jsonString.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const sections = JSON.parse(jsonString);
      if (!Array.isArray(sections)) {
        throw new Error('Expected array of sections');
      }

      return sections.map((section: any) => ({
        title: section.title || 'Untitled Section',
        description: section.description || '',
        content: section.content || '',
        subsections: Array.isArray(section.subsections)
          ? section.subsections.map((sub: any) => ({
              title: sub.title || 'Untitled Subsection',
              content: sub.content || '',
            }))
          : [],
      }));
    } catch (parseError) {
      console.error('Error parsing learning path JSON:', content);
      throw new Error(`Invalid JSON response from OpenAI: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error('OpenAI API error generating learning path:', error.message);
      throw error;
    }
    throw new Error('Unknown error while generating learning path');
  }
}

export async function answerLearningQuestion(
  sectionTitle: string,
  sectionContent: string,
  question: string,
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: `You are an expert tutor helping someone learn about: "${sectionTitle}"

Section Content:
${sectionContent}

Previous conversation:
${conversationHistory.map((msg) => `${msg.role === 'user' ? 'Student' : 'Tutor'}: ${msg.content}`).join('\n')}

Student's new question: "${question}"

Provide a clear, educational response that:
- Directly answers their question
- References the section content where relevant
- Includes practical examples if helpful
- Keeps the focus on learning and understanding
- Suggests follow-up concepts if appropriate

Response:`,
        },
      ],
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    return content.trim();
  } catch (error) {
    if (error instanceof Error) {
      console.error('OpenAI API error answering question:', error.message);
      throw error;
    }
    throw new Error('Unknown error while answering question');
  }
}

export async function evaluateAnswer(
  question: string,
  answer: string
): Promise<AnswerFeedback> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 800,
      messages: [
        {
          role: 'user',
          content: `You are an expert technical interviewer evaluating a candidate's response.

Question: "${question}"

User's Answer:
"${answer}"

Please evaluate this answer and provide feedback in the following JSON format (return ONLY valid JSON, no other text):
{
  "strengths": ["strength1", "strength2", "strength3"],
  "gaps": ["gap1", "gap2"],
  "score": 7,
  "suggestion": "Specific suggestion for improvement"
}

Where:
- strengths: 2-3 specific things they did well
- gaps: 2-3 areas for improvement or missing concepts
- score: 1-10 rating of the answer quality
- suggestion: One actionable tip to improve next time

Return only the JSON object, no additional text.`,
        },
      ],
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    try {
      // Remove markdown code blocks if present
      let jsonString = content.trim();
      if (jsonString.startsWith('```json')) {
        jsonString = jsonString.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonString.startsWith('```')) {
        jsonString = jsonString.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const feedback = JSON.parse(jsonString);
      return {
        strengths: Array.isArray(feedback.strengths) ? feedback.strengths : [],
        gaps: Array.isArray(feedback.gaps) ? feedback.gaps : [],
        score: typeof feedback.score === 'number' ? Math.min(10, Math.max(1, feedback.score)) : 5,
        suggestion: typeof feedback.suggestion === 'string' ? feedback.suggestion : 'Keep practicing and focus on edge cases.',
      };
    } catch (parseError) {
      console.error('Error parsing feedback JSON:', content);
      console.error('Parse error:', parseError);
      throw new Error(`Invalid JSON response from OpenAI: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error('OpenAI API error:', error.message);
      throw error;
    }
    throw new Error('Unknown error while evaluating answer');
  }
}
