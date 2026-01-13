import { Router } from 'express';
import { verificarToken } from "../middleware/authMiddleware.js";
import {
  verPais,
  estadosPais,
  verParroquias,
  verMunicipios,
  verNacionalidades,
  registrarEstudiante,
  createUser,
  validarUsuario,
  inscribirEstudiante,
  listarTiposDocumento,
  solicitarRecuperacion,
  restablecerContrasena,
  listarEstudiantesYCursos,
  crearCurso,
  listarCursos,
  crearModulo,
  listarModulos,
  eliminarCurso,
  editarModulo,
  eliminarModulo,
  crearLeccion,
  listarLecciones,
  crearRecurso,
  listarRecursos,
  crearEjercicio,
  listarEjercicios,
  registrarResultadoEjercicio,
  listarResultadosEjercicio,
  listarEjerciciosPorEstudiante,
  dashboardEstudiante,
  responderEjercicio,
  crearEvaluacion,
  listarEvaluacionesPorModulo,
  listarEstudiantesPorCurso,
  resultadosEjerciciosPorEstudianteCurso,
  registrarNotaEvaluacion,
  listarUsuarios,
  editarUsuario,
  eliminarUsuario,
  listarInscripciones,
  editarInscripcion,
  eliminarInscripcion,
  estadisticasDocente,
  editarLeccion,
  eliminarLeccion,
  editarRecurso,
  eliminarRecurso,
  imprimirLeccionesEstudiante,
  listarPuntajesEstudiante,
  editarPuntajeEjercicio,
  editarCurso,


} from '../controllers/users.controllers.js';

const router = Router();

// Obtener países
router.get('/paises', verPais);

// Obtener estados por país (usando query param: ?idPais=1)
router.get('/estadosPais', estadosPais);

// Obtener municipios por estado (por URL param)
router.get('/municipios/:idEstado', verMunicipios);

// Obtener parroquias por municipio
router.get('/parroquias/:idMunicipio', verParroquias);

// Obtener nacionalidades
router.get('/nacionalidades', verNacionalidades);

// Registrar estudiante
router.post('/registrar', registrarEstudiante);

router.post('/userss',createUser);

router.get('/tipos-documento', listarTiposDocumento);

router.post('/login',validarUsuario);


router.get('/estudiantes-cursos', listarEstudiantesYCursos);

// Inscribir estudiante en curso
router.post('/inscribir', inscribirEstudiante);


router.put('/editarcurso/:id',editarCurso);
router.post('/crearcurso', crearCurso);
router.get('/obtenercursos', listarCursos);
router.delete('/eliminarcurso/:id', eliminarCurso);
router.delete('/eliminarmodulo/:id', eliminarCurso);
router.post('/crearmodulo', crearModulo);
router.get('/obtenermodulos', listarModulos);
router.put('/editarmodulo/:id', editarModulo);
router.delete('/eliminarmodulo/:id', eliminarModulo);

router.post('/crearleccion', crearLeccion);
router.get('/obtenerlecciones', listarLecciones);

router.post('/crearrecurso', crearRecurso);
router.get('/obtenerrecursos', listarRecursos);

router.post('/crearejercicio', crearEjercicio);
router.get('/obtenerejercicios', listarEjercicios);

// Resultados de ejercicios
router.post('/responderejercicio', registrarResultadoEjercicio);
router.get('/resultadosejercicios', listarResultadosEjercicio);
router.get('/obtenerejercicios/:id_usuario', listarEjerciciosPorEstudiante);

router.get('/dashboard-estudiante/:id_usuario', dashboardEstudiante);
router.post('/responder-ejercicio', responderEjercicio);

router.post('/crear-evaluacion', crearEvaluacion);
router.get('/evaluaciones-modulo/:id_modulo', listarEvaluacionesPorModulo);
router.get('/estudiantes-curso/:id_curso', listarEstudiantesPorCurso);
router.get('/resultados-ejercicios/:id_usuario/:id_curso', resultadosEjerciciosPorEstudianteCurso);
router.post('/registrar-nota-evaluacion', registrarNotaEvaluacion);



router.get('/usuarios', listarUsuarios);
router.put('/usuarios/:id', editarUsuario);
router.delete('/usuarios/:id', eliminarUsuario);

router.get('/inscripciones', listarInscripciones);
router.put('/inscripciones/:id', editarInscripcion);
router.delete('/inscripciones/:id', eliminarInscripcion);

router.get('/dashboard-docente/estadisticas', estadisticasDocente);

router.put('/lecciones/:id', editarLeccion);
router.delete('/lecciones/:id', eliminarLeccion);

router.put('/recursos/:id', editarRecurso);
router.delete('/recursos/:id', eliminarRecurso);
//

router.post('/solicitar-recuperacion', solicitarRecuperacion);

router.post('/restablecer/:token', restablecerContrasena);

router.get('/imprimir-lecciones/:id_usuario/:id_curso', imprimirLeccionesEstudiante);
router.get('/puntajes-estudiante/:id_usuario/:id_curso', listarPuntajesEstudiante);
router.put('/puntaje-ejercicio/:id_resultado', editarPuntajeEjercicio);


export default router;
