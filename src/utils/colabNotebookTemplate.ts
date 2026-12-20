import type { EditPlanV1 } from '../types';
import { generateColabPythonScript } from './colabScriptTemplate';

export function generateColabNotebookJson(plan: EditPlanV1): string {
  const driveDir = (plan.sources.driveFolder || '/content/drive/MyDrive/CrickCut/').replace(/\/+$/, '');
  const pyCode = generateColabPythonScript(plan);

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: { name: 'CrickCut_AI_Colab_Renderer.ipynb', provenance: [] },
      kernelspec: { name: 'python3', display_name: 'Python 3' },
      language_info: { name: 'python' },
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: [
          '# CrickCut AI v3 — One-Click 1080p60 Cricket Renderer\n',
          `Place \`${plan.sources.videoFilename}\`, \`${plan.sources.musicFilename}\`, and \`edit_plan.json\` inside \`${driveDir}/\`, then click **Runtime → Run all**.`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          'from google.colab import drive\n',
          "drive.mount('/content/drive')\n",
          '!pip install -q opencv-python-headless pillow librosa soundfile numpy\n',
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `%%writefile ${driveDir}/render_cricket_edit.py\n`,
          pyCode,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `!python "${driveDir}/render_cricket_edit.py"\n`,
        ],
      },
    ],
  };

  return JSON.stringify(notebook, null, 2);
}
