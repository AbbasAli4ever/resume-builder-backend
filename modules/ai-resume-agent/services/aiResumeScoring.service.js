class AIResumeScoringService {

    calculateScore(data) {

        const score =
            (
                data.atsScore +
                data.grammarScore +
                data.keywordScore +
                data.impactScore
            ) / 4;

        return {
            overallScore: Math.round(score)
        };
    }
}

module.exports =
    new AIResumeScoringService();