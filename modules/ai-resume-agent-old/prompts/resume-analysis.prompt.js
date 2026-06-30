module.exports = ({ resume }) => `
Analyze resume and return JSON:

{
  atsScore: number,
  grammarScore: number,
  keywordScore: number,
  impactScore: number,
  recommendations:[]
}

Resume:
${resume}
`;